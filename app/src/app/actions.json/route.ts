import { ACTION_HEADERS } from "@/lib/server/actions";

// Maps claim pages to their Action API so Blink clients unfurl /c/<id> links.
export function GET() {
  return new Response(
    JSON.stringify({
      rules: [
        { pathPattern: "/c/*", apiPath: "/api/actions/claim/*" },
        { pathPattern: "/api/actions/**", apiPath: "/api/actions/**" },
      ],
    }),
    { headers: ACTION_HEADERS },
  );
}
export const OPTIONS = GET;
