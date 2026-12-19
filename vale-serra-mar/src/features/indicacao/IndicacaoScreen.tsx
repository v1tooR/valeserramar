import React, { useState, useRef } from "react";
import { View, Text, Keyboard } from "react-native";
import { randomUUID } from "expo-crypto";
import {
  Page,
  Field,
  Chip,
  Notice,
  Button,
  Row,
  Icon,
} from "../../components/ui";
import { useNav } from "../../navigation";
import { useStore } from "../../store";
import { styles as s } from "../../theme";
import { allCities, cityKey } from "../../domain/catalog";
import { ApiError } from "../../api/client";
import { foodTypes } from "../../domain/categories";
import {
  referralCategories,
  noteLimit,
  referralPayload,
  formSchema,
  type FormData,
} from "./types";
import { send, simulated } from "./service";

export function IndicacaoScreen() {
  const nav = useNav();
  const { state } = useStore();
  const [form, setForm] = useState<FormData>({
    name: "",
    city: state.city,
    category: "",
    contact: "",
    note: "",
  });
  const [tried, validate] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, confirm] = useState(false);
  const lock = useRef(false);
  const attempt = useRef({ key: "", id: "" });
  const matches = allCities.filter((c) =>
    cityKey(c).includes(cityKey(form.city)),
  );
  const canonical = matches.find((c) => cityKey(c) === cityKey(form.city));
  const check = formSchema.safeParse({ ...form, city: canonical ?? form.city });
  const errors =
    tried && !check.success ? check.error.flatten().fieldErrors : {};
  function change(key: keyof FormData, value: string) {
    if (lock.current) return;
    setForm((old) => ({
      ...old,
      ...(key === "category" && old.category !== value
        ? { foodType: undefined }
        : {}),
      [key]: value,
    }));
    setError("");
  }
  async function submit() {
    if (lock.current) return;
    Keyboard.dismiss();
    validate(true);
    if (!check.success) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const key = JSON.stringify(check.data);
      if (attempt.current.key !== key)
        attempt.current = { key, id: randomUUID() };
      await send(referralPayload(check.data), attempt.current.id);
      confirm(true);
    } catch (e) {
      setError(
        e instanceof ApiError && e.status === 429
          ? "Muitas tentativas. Aguarde um minuto e tente novamente."
          : e instanceof ApiError && e.status !== 404
            ? e.message
            : "Não foi possível confirmar o envio. Seus dados continuam aqui. Tente novamente.",
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <Page title="Indicar empresa" keyboardAware>
      {simulated && (
        <Notice tone="amber">Simulação local. Nenhum dado será enviado.</Notice>
      )}
      {done ? (
        <View style={s.card}>
          <Icon name="check-circle" size={28} />
          <Text
            accessibilityRole="header"
            accessibilityLiveRegion="polite"
            style={s.heading}
          >
            {simulated ? "Simulação concluída" : "Indicação recebida!"}
          </Text>
          <Text style={s.body}>
            {form.name.trim()} · {canonical}
            {form.foodType ? " · " + form.foodType : ""}
          </Text>
          <Text style={s.muted}>
            A indicação passa por análise antes de aparecer no guia.
          </Text>
          <Button title="Voltar ao início" onPress={() => nav.goBack()} />
        </View>
      ) : (
        <>
          <Field
            label="Nome da empresa"
            value={form.name}
            maxLength={120}
            editable={!busy}
            onChangeText={(v) => change("name", v)}
            error={errors.name?.[0]}
          />
          <Field
            label="Cidade"
            value={form.city}
            maxLength={80}
            editable={!busy}
            onChangeText={(v) => change("city", v)}
            error={errors.city?.[0]}
            autoCorrect={false}
            action={{
              icon: "x",
              label: "Trocar cidade da indicação",
              onPress: () => change("city", ""),
            }}
          />
          {!canonical &&
            (matches.length ? (
              <View>
                {matches.map((city) => (
                  <Row
                    continuous
                    key={city}
                    title={city}
                    icon="map-pin"
                    onPress={() => {
                      change("city", city);
                      Keyboard.dismiss();
                    }}
                  />
                ))}
              </View>
            ) : (
              <Text style={s.muted}>Nenhuma cidade encontrada.</Text>
            ))}
          <View style={{ gap: 4 }}>
            <Text style={s.label}>Categoria</Text>
            <View style={s.wrap}>
              {referralCategories.map((category) => (
                <Chip
                  key={category}
                  title={category}
                  selected={category === form.category}
                  onPress={() => change("category", category)}
                />
              ))}
            </View>
            {errors.category && (
              <Text accessibilityLiveRegion="polite" style={s.muted}>
                {errors.category[0]}
              </Text>
            )}
          </View>
          {form.category === "Alimentação" && (
            <View style={{ gap: 4 }}>
              <Text style={s.label}>Tipo de estabelecimento</Text>
              <View style={s.wrap}>
                {foodTypes.map(({ label }) => (
                  <Chip
                    key={label}
                    title={label}
                    selected={label === form.foodType}
                    onPress={() => change("foodType", label)}
                  />
                ))}
              </View>
              {errors.foodType && (
                <Text accessibilityRole="alert" style={s.muted}>
                  {errors.foodType[0]}
                </Text>
              )}
            </View>
          )}
          <Field
            label="Telefone ou contato (opcional)"
            maxLength={120}
            value={form.contact}
            error={errors.contact?.[0]}
            editable={!busy}
            autoCapitalize="none"
            onChangeText={(v) => change("contact", v)}
          />
          <Field
            label="Observação (opcional)"
            value={form.note}
            maxLength={Math.max(noteLimit(form.foodType), form.note.length)}
            error={errors.note?.[0]}
            multiline
            editable={!busy}
            onChangeText={(v) => change("note", v)}
          />
          {!!error && <Notice tone="amber">{error}</Notice>}
          <Button
            loading={busy}
            title={busy ? "Enviando…" : "Enviar indicação"}
            onPress={submit}
          />
        </>
      )}
    </Page>
  );
}
