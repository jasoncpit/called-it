"use client";
import Game from "./Game";
export default function Home() {
  return <Game online={!!process.env.NEXT_PUBLIC_SUPABASE_URL} />;
}
