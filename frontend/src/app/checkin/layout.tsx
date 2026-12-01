import { CheckinShell } from "@/components/checkin/CheckinShell";

export default function CheckinLayout({ children }: { children: React.ReactNode }) {
  return <CheckinShell>{children}</CheckinShell>;
}
