import { Hr, Link, Text } from 'react-email';
import * as React from 'react';
import {
  COLOR,
  finePrint,
  inlineLink,
  Layout,
  LinkFallback,
  paragraph,
  PrimaryButton,
} from './_components/layout';

// ADR-0018: one template for every notification (ADR-0015). What it
// says is put together by the notification module; this is only the look.
export interface NotificationEmailProps {
  heading: string;
  // A sentence under the heading, if the type has one.
  body?: string;
  buttonLabel: string;
  url: string;
  notificationsUrl: string;
  emailSettingsUrl: string;
  // ADR-0061: missing in the e-mails that always come.
  unsubscribeUrl?: string;
}

export const NotificationEmail = ({
  heading,
  body,
  buttonLabel,
  url,
  notificationsUrl,
  emailSettingsUrl,
  unsubscribeUrl,
}: NotificationEmailProps): React.JSX.Element => (
  <Layout preview={heading} heading={heading}>
    {body ? <Text style={paragraph}>{body}</Text> : null}
    <PrimaryButton href={url}>{buttonLabel}</PrimaryButton>
    <Hr style={{ borderColor: COLOR.border, margin: '32px 0 16px' }} />
    <LinkFallback url={url} />
    <Text style={finePrint}>
      Všechna upozornění najdeš i v aplikaci v{' '}
      <Link href={notificationsUrl} style={inlineLink}>
        přehledu upozornění
      </Link>
      . Které e-maily ti chodí, si{' '}
      <Link href={emailSettingsUrl} style={inlineLink}>
        nastavíš tady
      </Link>
      .
    </Text>
    {unsubscribeUrl ? (
      <Text style={{ ...finePrint, marginTop: 8 }}>
        Nechceš takové e-maily dostávat?{' '}
        <Link href={unsubscribeUrl} style={inlineLink}>
          Odhlásit odběr
        </Link>
        . Přihlašovat se nemusíš.
      </Text>
    ) : null}
  </Layout>
);

export default NotificationEmail;
