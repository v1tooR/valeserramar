import { useCallback, useEffect, useRef, useState } from "react";
import { Platform, AppState, Linking } from "react-native";
import * as Crypto from "expo-crypto";
import { ApiError, errorMessage } from "../api/client";
import {
  repository,
  type GoogleAuthInput,
  type GoogleAuthResult,
  type GoogleProof,
} from "../api/repository";

const returnUrl = /^valeserramar:\/\/auth\/google\/?$/i;
type AuthorizedGoogleResult = Exclude<GoogleAuthResult, { status: "pending" }>;
type Phase = "idle" | "opening" | "waiting" | "checking";

function googleError(
  error: unknown,
  starting: boolean,
  purpose?: GoogleAuthInput["purpose"],
) {
  if (error instanceof ApiError) {
    if (starting && (error.status === 404 || error.status === 503))
      return "O acesso com Google ainda não está disponível.";
    if (!starting && error.status === 404)
      return "Nenhuma conta vinculada. Use Criar conta para se cadastrar com o Google.";
    if (error.status === 409)
      return "Este e-mail já tem uma conta. Entre com e-mail e senha.";
    if (error.status === 410)
      return "A autorização expirou. Comece de novo pelo botão do Google.";
    if (!starting && error.status === 403 && purpose === "delete")
      return "Use a conta Google vinculada ao seu perfil para confirmar a exclusão.";
    if (!starting && error.status === 403)
      return "O acesso com Google não foi concluído. Tente novamente.";
  }
  return errorMessage(error);
}

export function useGoogleAuthorization(
  onAuthorized: (
    result: AuthorizedGoogleResult,
    proof: GoogleProof,
  ) => Promise<void>,
) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState("");
  const attempt = useRef<
    (GoogleProof & { purpose: GoogleAuthInput["purpose"] }) | null
  >(null);
  const busy = useRef(false);
  const mounted = useRef(false);
  const finish = useRef(onAuthorized);
  finish.current = onAuthorized;

  const check = useCallback(async () => {
    const current = attempt.current;
    if (!current || busy.current) return;
    busy.current = true;
    setPhase("checking");
    setError("");
    const proof = { state: current.state, verifier: current.verifier };
    try {
      const result = await repository.finishGoogleAuthorization(proof);
      if (!mounted.current || current !== attempt.current) return;
      if (result.status === "pending") {
        setPhase("waiting");
        return;
      }
      attempt.current = null;
      await finish.current(result, proof);
      if (mounted.current) setPhase("idle");
    } catch (e) {
      if (mounted.current) {
        if (
          e instanceof ApiError &&
          e.status === 0 &&
          attempt.current === current
        ) {
          setPhase("waiting");
        } else {
          attempt.current = null;
          setPhase("idle");
        }
        setError(googleError(e, false, current.purpose));
      }
    } finally {
      busy.current = false;
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    const urlSubscription = Linking.addEventListener("url", ({ url }) => {
      if (returnUrl.test(url)) void check();
    });
    const appStateSubscription = AppState.addEventListener(
      "change",
      (state) => {
        if (state === "active") void check();
      },
    );
    return () => {
      mounted.current = false;
      attempt.current = null;
      urlSubscription.remove();
      appStateSubscription.remove();
    };
  }, [check]);

  async function open(input: Omit<GoogleAuthInput, "challenge">) {
    if (busy.current || attempt.current) return;
    busy.current = true;
    const popup =
      Platform.OS === "web" ? window.open("about:blank", "_blank") : null;
    if (popup) popup.opener = null;
    setPhase("opening");
    setError("");
    try {
      const bytes = await Crypto.getRandomBytesAsync(32);
      const verifier = Array.from(bytes, (byte) =>
        byte.toString(16).padStart(2, "0"),
      ).join("");
      const challenge = await Crypto.digestStringAsync(
        Crypto.CryptoDigestAlgorithm.SHA256,
        verifier,
      );
      const { state, url } = await repository.startGoogleAuthorization({
        ...input,
        challenge,
      });
      if (!mounted.current) return;
      attempt.current = { state, verifier, purpose: input.purpose };
      if (Platform.OS === "web") {
        if (!popup || popup.closed)
          throw new ApiError(
            "Permita abrir uma nova aba para continuar com o Google.",
          );
        popup.location.replace(url);
      } else await Linking.openURL(url);
      if (mounted.current) setPhase("waiting");
    } catch (e) {
      popup?.close();
      attempt.current = null;
      if (mounted.current) {
        setError(googleError(e, true));
        setPhase("idle");
      }
    } finally {
      busy.current = false;
    }
  }

  function cancel() {
    if (busy.current) return;
    attempt.current = null;
    setPhase("idle");
    setError("");
  }

  return { phase, error, open, check, cancel };
}
