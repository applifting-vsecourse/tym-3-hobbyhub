import { Hr, Text } from 'react-email';
import * as React from 'react';
import {
  callout,
  COLOR,
  finePrint,
  Layout,
  LinkFallback,
  paragraph,
  PrimaryButton,
} from './_components/layout';

export const GROUP_INVITATION_SUBJECT = 'Pozvánka do skupiny na HobbyHubu';

// #296, ADR-0045: an admin of a group invited this address. Like every e-mail
// it names neither the group nor who invited: both are behind the link.
export interface GroupInvitationProps {
  url: string;
  validDays: number;
}

export const GroupInvitation = ({
  url,
  validDays,
}: GroupInvitationProps): React.JSX.Element => (
  <Layout
    preview="Někdo tě zve do své skupiny na HobbyHubu."
    heading="Pozvánka do skupiny"
  >
    <Text style={paragraph}>
      Správce jedné skupiny na HobbyHubu tě zve, aby ses k nim přidal(a). Klikni
      na tlačítko, podívej se na skupinu a pozvánku přijmi, nebo odmítni.
      Přijmout ji jde jen s účtem na tuto e-mailovou adresu: pokud ho ještě
      nemáš, zaregistruj se na ni a odkaz tě pak vrátí zpátky ke skupině.
    </Text>
    <PrimaryButton href={url}>Zobrazit pozvánku</PrimaryButton>
    <Text style={callout}>
      Odkaz platí {validDays} dní a dá se použít jen jednou.
    </Text>
    <Hr style={{ borderColor: COLOR.border, margin: '32px 0 16px' }} />
    <LinkFallback url={url} />
    <Text style={finePrint}>
      Pokud nikoho z HobbyHubu neznáš, tento e-mail ignoruj. Bez přijetí se nic
      nestane.
    </Text>
  </Layout>
);

export default GroupInvitation;
