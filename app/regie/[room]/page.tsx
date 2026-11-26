import RegieClient from "./RegieClient";
import "../../regie.css";

export const metadata = { title: "Regie · Familienduell" };

export default async function Page({ params }: { params: Promise<{ room: string }> }) {
  const { room } = await params;
  return <RegieClient room={room.toUpperCase()} />;
}
