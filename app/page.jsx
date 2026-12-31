"use client";
import Game from "./Game";
import { createClient } from "@supabase/supabase-js";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
let client;
export default function Home() {
  if (typeof window !== "undefined" && url)
    client ??= createClient(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  return <Game auth={client?.auth} online={!!url} />;
}
