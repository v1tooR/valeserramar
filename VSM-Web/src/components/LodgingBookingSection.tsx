import React from "react";
import { StyleSheet, Text, View } from "react-native";
import type { Business, LodgingBookingInfo } from "../domain/models";
import { openExternal } from "../services/external";
import { colors as c, styles as s } from "../theme";
import { Badge, Button, Icon, Section, type IconName } from "./ui";

export function LodgingBookingSection({
  business,
  details,
}: {
  business: Business;
  details: LodgingBookingInfo;
}) {
  const times = [
    {
      label: "Check-in",
      icon: "log-in",
      value: details.checkIn || business.checkIn,
    },
    {
      label: "Check-out",
      icon: "log-out",
      value: details.checkOut || business.checkOut,
    },
  ] satisfies { label: string; icon: IconName; value: string }[];
  const sources = details.sources.filter(
    (url) => !details.links.some((link) => link.url === url),
  );
  return (
    <>
      <Section title="Estadia e reservas" />
      <View style={s.card}>
        {times.some(({ value }) => value) && (
          <View style={s.wrap}>
            {times
              .filter(({ value }) => value)
              .map(({ label, icon, value }) => (
                <View key={label} style={styles.time}>
                  <Icon name={icon} size={18} />
                  <View style={s.grow}>
                    <Text style={s.muted}>{label}</Text>
                    <Text style={s.label}>{value}</Text>
                  </View>
                </View>
              ))}
          </View>
        )}
        {!!details.roomSummary && (
          <Text style={s.label}>{details.roomSummary}</Text>
        )}
        {details.amenities.length > 0 && (
          <View style={s.wrap}>
            {details.amenities.map((amenity, index) => (
              <Badge key={`${amenity}-${index}`} text={amenity} />
            ))}
          </View>
        )}
        {details.details.map(({ label, value }, index) => (
          <View key={`${label}-${index}`}>
            <Text style={s.label}>{label}</Text>
            <Text style={s.muted}>{value}</Text>
          </View>
        ))}
        {!!details.notes && <Text style={s.body}>{details.notes}</Text>}
        {details.links.length > 0 && (
          <>
            <Text style={s.muted}>
              Consulte disponibilidade, valores e condições nos canais abaixo.
            </Text>
            {details.links.map(({ label, url }, index) => (
              <Button
                key={`${url}-${index}`}
                title={label}
                icon="external-link"
                secondary
                onPress={() => openExternal(url)}
              />
            ))}
          </>
        )}
        {sources.length > 0 && (
          <>
            <Text style={s.label}>Fontes consultadas</Text>
            {sources.map((url, index) => (
              <Text
                key={`${url}-${index}`}
                accessibilityRole="link"
                onPress={() => openExternal(url)}
                style={styles.source}
              >
                {new URL(url).hostname}
              </Text>
            ))}
          </>
        )}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  time: {
    ...s.row,
    flexGrow: 1,
    minWidth: 120,
    backgroundColor: c.soft,
    borderRadius: 12,
    padding: 10,
  },
  source: {
    color: c.green,
    paddingVertical: 7,
    textDecorationLine: "underline",
  },
});
