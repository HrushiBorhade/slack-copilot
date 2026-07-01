export default function Home() {
  return (
    <main style={{ padding: "2rem", fontFamily: "monospace" }}>
      <h1>Slack Agent</h1>
      <p>Status: Running</p>
      <p>Endpoints:</p>
      <ul>
        <li>POST /api/slack/events — Slack Events API webhook</li>
        <li>GET /api/slack/configure — View channel rules</li>
        <li>POST /api/slack/configure — Update channel rules</li>
      </ul>
    </main>
  );
}
