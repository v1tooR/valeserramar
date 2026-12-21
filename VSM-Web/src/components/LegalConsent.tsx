import React, { useState } from "react";
import { Text, View } from "react-native";
import { legalLinks } from "../legal";
import { openExternal } from "../services/external";
import { useStore } from "../store";
import { styles as s } from "../theme";
import { Button, Page, Row, Toggle } from "./ui";

export function AdvertiserConsent({ value, onChange }: { value: boolean; onChange: (checked: boolean) => void }) {
  return (
    <>
      <Row title="Ler os Termos do Anunciante" icon="file-text"
        onPress={() => openExternal(legalLinks.advertiserTerms)} />
      <Toggle title="Li e aceito os Termos do Anunciante" value={value} onChange={onChange} />
    </>
  );
}

export function AdvertiserTermsCard() {
  const { acceptAdvertiserTerms } = useStore();
  const [checked, setChecked] = useState(false);
  return (
    <View style={[s.card, { gap: 13 }]}>
      <Text accessibilityRole="header" style={s.heading}>Termos do anunciante</Text>
      <Text style={s.body}>Confirme o aceite para anunciar no guia.</Text>
      <AdvertiserConsent value={checked} onChange={setChecked} />
      <Button title="Confirmar aceite" icon="check" disabled={!checked} onPress={acceptAdvertiserTerms} />
    </View>
  );
}

export function AdvertiserTermsScreen() {
  return (
    <Page title="Termos do anunciante">
      <AdvertiserTermsCard />
    </Page>
  );
}
