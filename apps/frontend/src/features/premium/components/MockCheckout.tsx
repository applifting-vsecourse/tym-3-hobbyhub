import { zodResolver } from "@hookform/resolvers/zod"
import { useMutation, useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { FlaskConical } from "lucide-react"
import { useForm } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { ROUTES } from "@/app/routes"
import { AppForm } from "@/components/form/AppForm"
import { Loader } from "@/components/hobbyhub/Loader"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { FormControl, FormField, FormItem, FormLabel } from "@/components/ui/form"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { formatMoney } from "@/lib/formatMoney"
import { goTo } from "@/lib/redirect"

import {
  cancelMockCheckout,
  mockCheckoutQueryOptions,
  payMockCheckout,
} from "@/features/premium/api/premiumRequests"
import type { MockCheckout as Checkout } from "@/features/premium/api/premiumSchemas"

const schema = z.object({ cardNumber: z.string().min(1) })

// What the page says is paid for, in the user's language.
const PURPOSE_KEYS = {
  PREMIUM: "premium.gateway.purpose.subscription",
  CARD_VERIFICATION: "premium.gateway.purpose.verification",
  EVENT_TOPPING: "premium.gateway.purpose.topping",
  EVENT_PROMOTION: "premium.gateway.purpose.promotion",
} as const satisfies Record<Checkout["purpose"], string>

type MockCheckoutValues = z.infer<typeof schema>

/** How long the mock gateway "talks to the bank" before it decides. */
export const BANK_DELAY_MS = 2500

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

// "4242424242424242" → "4242 4242 4242 4242"
const groupDigits = (number: string) => number.replace(/(\d{4})(?=\d)/g, "$1 ")

/**
 * #297, ADR-0032: the page of the mock payment gateway, standing in for what
 * a real gateway shows on its own domain. It charges nothing and says so; the
 * user picks a test card, pays or gives up, and goes back to the app with the
 * signed result.
 */
export function MockCheckout({
  session,
  bankDelayMs = BANK_DELAY_MS,
}: {
  session: string
  /** Shorter in tests. */
  bankDelayMs?: number
}) {
  const { t } = useTranslation()
  const query = useQuery({ ...mockCheckoutQueryOptions(session), enabled: session !== "" })

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="typo-h1 text-foreground">{t("premium.gateway.title")}</h1>
        <Alert>
          <FlaskConical aria-hidden />
          <AlertTitle>{t("premium.gateway.testTitle")}</AlertTitle>
          <AlertDescription>{t("premium.gateway.testDescription")}</AlertDescription>
        </Alert>
      </div>

      {session === "" || query.isError ? (
        <div className="flex flex-col items-start gap-4">
          <p className="typo-body text-muted-foreground">{t("premium.gateway.notFound")}</p>
          <Button
            asChild
            variant="outline"
          >
            <Link to={ROUTES.premium}>{t("premium.gateway.backToPremium")}</Link>
          </Button>
        </div>
      ) : query.isPending ? (
        <Loader
          variant="dice"
          label={t("premium.gateway.loading")}
        />
      ) : (
        <CheckoutForm
          session={session}
          checkout={query.data}
          bankDelayMs={bankDelayMs}
        />
      )}
    </div>
  )
}

function CheckoutForm({
  session,
  checkout,
  bankDelayMs,
}: {
  session: string
  checkout: Checkout
  bankDelayMs: number
}) {
  const { t, i18n } = useTranslation()
  const amount = formatMoney(checkout.amount, checkout.currency, i18n.resolvedLanguage)
  const form = useForm<MockCheckoutValues>({
    resolver: zodResolver(schema),
    defaultValues: { cardNumber: checkout.testCards[0]?.number ?? "" },
  })
  const pay = useMutation({
    // A real gateway takes a while to hear from the bank, paid or declined.
    mutationFn: async (cardNumber: string) => {
      const [answer] = await Promise.all([payMockCheckout(session, cardNumber), wait(bankDelayMs)])
      return answer
    },
    onSuccess: ({ redirectUrl }) => goTo(redirectUrl),
  })
  const cancel = useMutation({
    mutationFn: () => cancelMockCheckout(session),
    onSuccess: ({ redirectUrl }) => goTo(redirectUrl),
  })
  // Stays busy while the browser goes back to the app.
  const isBusy = pay.isPending || pay.isSuccess || cancel.isPending || cancel.isSuccess
  const isPaying = pay.isPending || pay.isSuccess

  if (isPaying) {
    return (
      <div className="flex justify-center py-8">
        <Loader
          variant="dice"
          label={t("premium.gateway.processing")}
        />
      </div>
    )
  }

  return (
    <AppForm
      form={form}
      // Picking a test card costs nothing to lose.
      isGuarded={false}
      onSubmit={async (values) => {
        await pay.mutateAsync(values.cardNumber)
      }}
      className="flex flex-col gap-6"
    >
      <div className="flex flex-col gap-1">
        {/* The shop's description comes in one language; the page says it in the user's. */}
        <span className="typo-body text-muted-foreground">{t(PURPOSE_KEYS[checkout.purpose])}</span>
        <span className="typo-h2 text-foreground">{amount}</span>
        {checkout.purpose === "CARD_VERIFICATION" ? (
          <span className="typo-small text-muted-foreground">
            {t("premium.gateway.verification")}
          </span>
        ) : null}
      </div>

      <FormField
        control={form.control}
        name="cardNumber"
        render={({ field }) => (
          <FormItem className="gap-3">
            <FormLabel>{t("premium.gateway.card")}</FormLabel>
            <FormControl>
              <RadioGroup
                value={field.value}
                onValueChange={field.onChange}
                // A <label for> does not name a radiogroup, which is no form control.
                aria-label={t("premium.gateway.card")}
                className="gap-0"
              >
                {checkout.testCards.map((card) => (
                  <Label
                    key={card.number}
                    className="min-h-11 gap-3 py-2"
                  >
                    <RadioGroupItem value={card.number} />
                    <span className="flex flex-col">
                      <span className="typo-label-lg text-foreground tabular-nums">
                        {groupDigits(card.number)}
                      </span>
                      <span className="typo-small text-muted-foreground">
                        {t(`premium.gateway.behaviour.${card.behaviour}`)}
                      </span>
                    </span>
                  </Label>
                ))}
              </RadioGroup>
            </FormControl>
          </FormItem>
        )}
      />

      {pay.isError || cancel.isError ? (
        <Alert variant="destructive">
          <AlertDescription>{t("premium.gateway.failed")}</AlertDescription>
        </Alert>
      ) : null}

      <div className="flex flex-col gap-3 md:flex-row">
        <Button
          type="submit"
          disabled={isBusy}
        >
          {t("premium.gateway.pay", { amount })}
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={isBusy}
          onClick={() => cancel.mutate()}
        >
          {t("premium.gateway.cancel")}
        </Button>
      </div>
    </AppForm>
  )
}
