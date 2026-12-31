import "./style.css";
export const metadata = { title: "Called It! • 2027 Bingo" };
export default function Layout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
