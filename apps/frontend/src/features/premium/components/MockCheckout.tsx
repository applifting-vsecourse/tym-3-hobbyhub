import { zodResolver } from "@hookform/resolvers/zod"
import { useMutation, useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import cardValidator from "card-validator"
import type { TFunction } from "i18next"
import { CreditCard, FlaskConical } from "lucide-react"
import { useForm } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { ROUTES } from "@/app/routes"
import { AppForm } from "@/components/form/AppForm"
import { Loader } from "@/components/hobbyhub/Loader"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { formatMoney } from "@/lib/formatMoney"
import { goTo } from "@/lib/redirect"

import {
  cancelMockCheckout,
  mockCheckoutQueryOptions,
  payMockCheckout,
  type MockCardDetails,
} from "@/features/premium/api/premiumRequests"
import type { MockCheckout as Checkout } from "@/features/premium/api/premiumSchemas"

const digitsOnly = (value: string) => value.replace(/\D/g, "")

// The brand the first digits belong to (Visa, Mastercard, …), null while
// they could still be more than one.
const cardTypeOf = (digits: string) => cardValidator.number(digits).card

// "4242424242424242" → "4242 4242 4242 4242", as the brand prints it
// (American Express 4-6-5), cut at the longest number the brand issues.
const formatCardNumber = (value: string) => {
  const card = cardTypeOf(digitsOnly(value))
  const digits = digitsOnly(value).slice(0, card ? Math.max(...card.lengths) : 19)
  const gaps = card?.gaps ?? [4, 8, 12, 16]
  return [...digits].map((digit, index) => (gaps.includes(index) ? ` ${digit}` : digit)).join("")
}

// "1230" → "12/30": the slash comes by itself once the month is typed.
const formatExpiry = (value: string) => {
  const digits = digitsOnly(value).slice(0, 4)
  return digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits
}

/**
 * ADR-0032: the same checks the gateway makes (`mockCardViolations`), so a
 * card it would refuse is never sent. Only test cards are taken: the gateway
 * runs in production, and a real card number must not leave the browser.
 */
const makeSchema = (t: TFunction, testCardNumbers: string[]) =>
  z
    .object({ cardNumber: z.string(), expiry: z.string(), cvc: z.string() })
    .superRefine((values, ctx) => {
      const digits = digitsOnly(values.cardNumber)
      const number = cardValidator.number(digits)
      if (!number.isValid) {
        ctx.addIssue({
          code: "custom",
          path: ["cardNumber"],
          message: t("premium.gateway.validation.number"),
        })
      } else if (!testCardNumbers.includes(digits)) {
        ctx.addIssue({
          code: "custom",
          path: ["cardNumber"],
          message: t("premium.gateway.validation.notTestCard"),
        })
      }
      if (!cardValidator.expirationDate(values.expiry).isValid) {
        ctx.addIssue({
          code: "custom",
          path: ["expiry"],
          message: t("premium.gateway.validation.expiry"),
        })
      }
      if (
        !/^\d+$/.test(values.cvc) ||
        !cardValidator.cvv(values.cvc, number.card?.code.size ?? [3, 4]).isValid
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["cvc"],
          message: t("premium.gateway.validation.cvc"),
        })
      }
    })

// What the page says is paid for, in the user's language.
const PURPOSE_KEYS = {
  PREMIUM: "premium.gateway.purpose.subscription",
  CARD_VERIFICATION: "premium.gateway.purpose.verification",
  EVENT_TOPPING: "premium.gateway.purpose.topping",
  EVENT_PROMOTION: "premium.gateway.purpose.promotion",
} as const satisfies Record<Checkout["purpose"], string>

type MockCheckoutValues = z.infer<ReturnType<typeof makeSchema>>

/** How long the mock gateway "talks to the bank" before it decides. */
export const BANK_DELAY_MS = 2500 + Math.random() * (10000 - 2500)

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

/**
 * #297, ADR-0032: the page of the mock payment gateway, standing in for what
 * a real gateway shows on its own domain. It charges nothing and says so; the
 * user fills in a test card (number, expiry, CVC), pays or gives up, and goes
 * back to the app with the signed result. The test cards are in ADR-0032,
 * not on the page.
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
    resolver: zodResolver(
      makeSchema(
        t,
        checkout.testCards.map((card) => card.number),
      ),
    ),
    defaultValues: { cardNumber: "", expiry: "", cvc: "" },
  })
  const pay = useMutation({
    // A real gateway takes a while to hear from the bank, paid or declined.
    mutationFn: async (card: MockCardDetails) => {
      const [answer] = await Promise.all([payMockCheckout(session, card), wait(bankDelayMs)])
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
      // A card typed in again costs little; asking before leaving the gateway
      // would only stand in the way of "Zrušit platbu".
      isGuarded={false}
      onSubmit={async (values) => {
        await pay.mutateAsync({
          number: digitsOnly(values.cardNumber),
          expiry: values.expiry,
          cvc: values.cvc,
        })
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

      {/* No autofill: the browser must not offer the user's real saved card. */}
      <div className="flex flex-col gap-4">
        <FormField
          control={form.control}
          name="cardNumber"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t("premium.gateway.fields.number")}</FormLabel>
              <div className="relative">
                <FormControl>
                  <Input
                    {...field}
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder={t("premium.gateway.placeholders.number")}
                    className="pr-40 tabular-nums"
                    onChange={(event) => field.onChange(formatCardNumber(event.target.value))}
                  />
                </FormControl>
                <CardBrand digits={digitsOnly(field.value)} />
              </div>
              <FormMessage />
            </FormItem>
          )}
        />
        <div className="grid grid-cols-2 items-start gap-4">
          <FormField
            control={form.control}
            name="expiry"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t("premium.gateway.fields.expiry")}</FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder={t("premium.gateway.placeholders.expiry")}
                    className="tabular-nums"
                    onChange={(event) => field.onChange(formatExpiry(event.target.value))}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="cvc"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t("premium.gateway.fields.cvc")}</FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder={t("premium.gateway.placeholders.cvc")}
                    className="tabular-nums"
                    onChange={(event) => field.onChange(digitsOnly(event.target.value).slice(0, 4))}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
      </div>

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

/**
 * Which card the number is, recognised from its first digits, at the end of
 * the field; read out when it changes. Brand names are not translated.
 */
const CardBrand = ({ digits }: { digits: string }) => {
  const card = digits ? cardTypeOf(digits) : null
  return (
    <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center gap-2 typo-label text-muted-foreground">
      <span aria-live="polite">{card?.niceType}</span>
      <CreditCard
        aria-hidden
        className="size-5"
      />
    </span>
  )
}
