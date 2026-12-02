export function editorialClient(signal) {
  return async function request(path, method = "GET", body) {
    const token = sessionStorage.getItem("imperio.session");
    const headers = { Accept: "application/json" };
    if (token) headers.Authorization = "Bearer " + token;
    if (body) headers["Content-Type"] = "application/json";
    const res = await fetch("/api/editorial" + path, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
      signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
    });
    if (!res.ok) {
      const problem = await res.json().catch(() => ({}));
      throw new Error(
        problem.detail ||
          (res.status === 401
            ? "Entre em Conta para continuar."
            : "Serviço editorial indisponível."),
      );
    }
    const result = await res.json();
    signal.throwIfAborted();
    return result;
  };
}
