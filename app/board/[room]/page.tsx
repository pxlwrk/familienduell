import BoardClient from "./BoardClient";

export const metadata = { title: "Board · Familienduell" };

export default async function Page({ params }: { params: Promise<{ room: string }> }) {
  const { room } = await params;
  return <BoardClient room={room.toUpperCase()} />;
}
