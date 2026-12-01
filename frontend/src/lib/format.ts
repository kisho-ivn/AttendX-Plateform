const TZ = "Asia/Colombo";

export function formatTime(iso: string | null | undefined): string {
  if (!iso) return "–";
  return new Date(iso).toLocaleTimeString("en-LK", { hour: "2-digit", minute: "2-digit", timeZone: TZ });
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "–";
  return new Date(iso).toLocaleString("en-LK", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: TZ,
  });
}

export function formatDate(ymd: string): string {
  return new Date(`${ymd}T00:00:00Z`).toLocaleDateString("en-LK", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** "+94771234567" -> "077 123 4567" */
export function formatPhone(phone: string): string {
  const local = phone.startsWith("+94") ? `0${phone.slice(3)}` : phone;
  return local.replace(/^(\d{3})(\d{3})(\d{4})$/, "$1 $2 $3");
}

/** Value for <input type="datetime-local"> in Sri Lanka time. */
export function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(new Date(iso).getTime() + 5.5 * 3600_000);
  return d.toISOString().slice(0, 16);
}

/** <input type="datetime-local"> value (Sri Lanka time) -> ISO with offset. */
export function fromLocalInput(value: string): string | null {
  return value ? `${value}:00+05:30` : null;
}
