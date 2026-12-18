export function connectionMessage(error: string) {
  if (
    /confira sua internet|sem internet|network request failed|offline|failed to fetch/i.test(
      error,
    )
  )
    return "Sem conexão com o guia. Confira sua internet.";
  return error;
}
