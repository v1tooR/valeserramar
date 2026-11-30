import React, { useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Calendar } from "./Calendar";
import { Tap } from "./Motion";
import { Button, Field, Icon } from "./ui";
import { dateKey, phoneDigits, validTime } from "../domain/logic";
import { colors as c, styles as s } from "../theme";

type InputField = {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
};

export function formatPhone(value: string) {
  const digits = phoneDigits(value);
  const international =
    /^\s*\+/.test(value) || (digits.length > 11 && digits.startsWith("55"));
  if (international && !digits.startsWith("55")) return `+${digits}`;
  const number = international ? digits.slice(2) : digits;
  const country = international ? "+55" : "";
  if (!number) return country;
  if (number.length <= 2) return `${country ? country + " " : ""}(${number}`;
  const area = number.slice(0, 2);
  const local = number.slice(2);
  const split = local.length > 8 ? 5 : 4;
  const formatted =
    local.length > split
      ? `${local.slice(0, split)}-${local.slice(split)}`
      : local;
  return `${country ? country + " " : ""}(${area}) ${formatted}`;
}

export function PhoneField({
  label,
  value,
  onChangeText,
  editable,
}: InputField & { editable?: boolean }) {
  return (
    <Field
      label={label}
      value={formatPhone(value)}
      onChangeText={(text) =>
        onChangeText((/^\s*\+/.test(text) ? "+" : "") + phoneDigits(text))
      }
      keyboardType="phone-pad"
      inputMode="tel"
      autoComplete="tel"
      placeholder="(12) 99999-9999"
      editable={editable}
    />
  );
}

function PickerField({
  label,
  text,
  icon,
  onPress,
}: {
  label: string;
  text: string;
  icon: "calendar" | "clock";
  onPress: () => void;
}) {
  return (
    <View>
      <Text style={s.label}>{label}</Text>
      <Tap
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint={text}
        onPress={onPress}
        style={[s.field, styles.trigger]}
      >
        <Icon name={icon} size={19} />
        <Text style={[s.body, styles.triggerText]}>{text}</Text>
        <Icon name="chevron-down" size={16} />
      </Tap>
    </View>
  );
}

function PickerModal({
  title,
  close,
  apply,
  disabled,
  children,
}: React.PropsWithChildren<{
  title: string;
  close: () => void;
  apply: () => void;
  disabled: boolean;
}>) {
  return (
    <Modal visible transparent animationType="fade" onRequestClose={close}>
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={styles.sheet} accessibilityViewIsModal>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.sheetContent}
          >
            <Text accessibilityRole="header" style={s.heading}>
              {title}
            </Text>
            {children}
            <View
              style={[s.row, { justifyContent: "flex-end", flexWrap: "wrap" }]}
            >
              <Button secondary title="Cancelar" onPress={close} />
              <Button
                title="Aplicar"
                icon="check"
                disabled={disabled}
                onPress={apply}
              />
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const dateLabel = (date: string) =>
  date ? date.split("-").reverse().join("/") : "";

export function DateField({
  label,
  start,
  end,
  onChange,
  pastAllowed = false,
}: {
  label: string;
  start: string;
  end?: string;
  onChange: (start: string, end: string) => void;
  pastAllowed?: boolean;
}) {
  const range = end !== undefined;
  const [draft, setDraft] = useState<{
    start: string;
    end: string;
    pickingEnd: boolean;
  } | null>(null);
  const text = range
    ? start && end
      ? `${dateLabel(start)} – ${dateLabel(end)}`
      : "Escolher check-in e check-out"
    : dateLabel(start) || "Selecionar data";

  function select(day: string) {
    setDraft((current) => {
      if (!current) return null;
      if (range && current.pickingEnd && day > current.start)
        return { ...current, end: day, pickingEnd: false };
      return { start: day, end: "", pickingEnd: range };
    });
  }

  return (
    <>
      <PickerField
        label={label}
        text={text}
        icon="calendar"
        onPress={() => setDraft({ start, end: end ?? "", pickingEnd: false })}
      />
      {draft && (
        <PickerModal
          title={label}
          close={() => setDraft(null)}
          disabled={
            !draft.start ||
            (!pastAllowed && draft.start < dateKey(new Date())) ||
            (range && draft.end <= draft.start)
          }
          apply={() => {
            onChange(draft.start, draft.end);
            setDraft(null);
          }}
        >
          {range && (
            <Text style={s.muted}>
              {draft.pickingEnd
                ? "Selecione a data de saída."
                : "Selecione a data de chegada."}
            </Text>
          )}
          <Calendar
            start={draft.start}
            end={draft.end}
            pastAllowed={pastAllowed}
            onSelect={select}
          />
        </PickerModal>
      )}
    </>
  );
}

export function TimeField({ label, value, onChangeText }: InputField) {
  const [draft, setDraft] = useState<{ hour: string; minute: string } | null>(
    null,
  );
  const time = draft
    ? `${draft.hour.padStart(2, "0")}:${draft.minute.padStart(2, "0")}`
    : "";
  const valid = Boolean(draft?.hour && draft.minute && validTime(time));

  return (
    <>
      <PickerField
        label={label}
        text={validTime(value) ? value : "Selecionar horário"}
        icon="clock"
        onPress={() => {
          const [hour, minute] = validTime(value) ? value.split(":") : ["", ""];
          setDraft({ hour, minute });
        }}
      />
      {draft && (
        <PickerModal
          title={label}
          close={() => setDraft(null)}
          disabled={!valid}
          apply={() => {
            onChangeText(time);
            setDraft(null);
          }}
        >
          <View style={s.row}>
            <View style={s.grow}>
              <Field
                label="Hora"
                value={draft.hour}
                placeholder="00"
                inputMode="numeric"
                keyboardType="number-pad"
                maxLength={2}
                onChangeText={(text) =>
                  setDraft({ ...draft, hour: phoneDigits(text) })
                }
              />
            </View>
            <View style={s.grow}>
              <Field
                label="Minutos"
                value={draft.minute}
                placeholder="00"
                inputMode="numeric"
                keyboardType="number-pad"
                maxLength={2}
                onChangeText={(text) =>
                  setDraft({ ...draft, minute: phoneDigits(text) })
                }
              />
            </View>
          </View>
          <Text style={s.muted}>
            Use horas de 00 a 23 e minutos de 00 a 59.
          </Text>
        </PickerModal>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  trigger: { ...s.row, minHeight: 46, paddingVertical: 9 },
  triggerText: { flex: 1, minWidth: 0 },
  overlay: {
    flex: 1,
    backgroundColor: "#101C1880",
    padding: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  sheet: {
    width: "100%",
    maxWidth: 400,
    maxHeight: "94%",
    backgroundColor: c.white,
    borderRadius: 22,
  },
  sheetContent: { padding: 16, gap: 14 },
});
