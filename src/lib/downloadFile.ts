import api from './axios';

/** Descarga un archivo de la API. Con responseType blob el error llega como Blob: se convierte a JSON para mostrar el mensaje del backend. */
export async function downloadFile(url: string, params: Record<string, unknown>, fileName: string): Promise<void> {
  try {
    const response = await api.get(url, { params, responseType: 'blob' });
    const href = URL.createObjectURL(response.data);
    const link = document.createElement('a');
    link.href = href;
    link.download = fileName;
    link.click();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
  } catch (error) {
    const response = (error as { response?: { data?: unknown } })?.response;
    if (response?.data instanceof Blob) {
      try {
        const body = JSON.parse(await response.data.text());
        const messages = body.errors ? Object.values(body.errors as Record<string, string[]>).flat() : [];
        throw new Error(messages[0] ?? body.message);
      } catch (parsed) {
        if (parsed instanceof Error && !(parsed instanceof SyntaxError) && parsed.message) throw parsed;
      }
    }
    throw error;
  }
}
