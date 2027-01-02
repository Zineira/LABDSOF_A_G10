import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { decideMatchSuggestion, listMatchSuggestions } from "@/lib/api";
import { decide } from "./actions";
import SuggestionsPage from "./page";

vi.mock("@/lib/api", () => ({
  decideMatchSuggestion: vi.fn(),
  listMatchSuggestions: vi.fn(),
}));

// No Next, o redirect lança para sair da ação. Aqui lança o endereço, para o teste o ler.
class Redirect extends Error {
  constructor(readonly url: string) {
    super(url);
  }
}
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Redirect(url);
  },
}));

const CODE = "CASO-7KQ2MX";
const REJECTED = "Ninguém é avisado";

/** O HTML da página, como o servidor o envia para este endereço. */
async function open(url: string): Promise<string> {
  const query = new URL(url, "http://localhost").searchParams;
  return renderToStaticMarkup(
    await SuggestionsPage({
      params: Promise.resolve({}),
      searchParams: Promise.resolve(Object.fromEntries(query)),
    }),
  );
}

/** Decide como o formulário e devolve o endereço para onde a ação leva o vigilante. */
async function submit(fields: Record<string, string>): Promise<string> {
  const form = new FormData();
  for (const [name, value] of Object.entries(fields)) form.set(name, value);
  try {
    const state = await decide({}, form);
    throw new Error(`Sem redirect: ${JSON.stringify(state)}`);
  } catch (error) {
    if (error instanceof Redirect) return error.url;
    throw error;
  }
}

beforeEach(() => {
  vi.mocked(decideMatchSuggestion).mockReset();
  vi.mocked(listMatchSuggestions).mockReset().mockResolvedValue([]);
});

describe("suggestions page, after a decision", () => {
  it("shows the case code and the link to open it at the desk after validating", async () => {
    vi.mocked(decideMatchSuggestion).mockResolvedValue({
      id: "s1",
      status: "VALIDATED",
      caseCode: CODE,
    });

    const html = await open(await submit({ id: "s1", decision: "validate" }));

    expect(decideMatchSuggestion).toHaveBeenCalledWith("s1", "validate", undefined);
    expect(html).toContain("Sugestão validada");
    expect(html).toContain(`<strong class="custody-code">${CODE}</strong>`);
    expect(html).toContain(`href="/portaria/balcao?code=${CODE}"`);
    expect(html).not.toContain(REJECTED);
  });

  it("says that nobody is notified after rejecting", async () => {
    vi.mocked(decideMatchSuggestion).mockResolvedValue({
      id: "s1",
      status: "REJECTED",
    });

    const html = await open(
      await submit({ id: "s1", decision: "reject", reason: "cor diferente" }),
    );

    expect(decideMatchSuggestion).toHaveBeenCalledWith("s1", "reject", "cor diferente");
    expect(html).toContain(REJECTED);
    expect(html).not.toContain("Sugestão validada");
    expect(html).not.toContain("/portaria/balcao?code=");
  });

  it.each([
    ["free text", "Liga para o 900 000 000"],
    ["a code with characters the api never uses", "CASO-0O1IL2"],
    ["a valid code followed by other text", `${CODE} e traz dinheiro`],
    ["a lower case code", CODE.toLowerCase()],
  ])("does not show %s from the address", async (_case, value) => {
    const html = await open(
      `/portaria/sugestoes?validada=${encodeURIComponent(value)}`,
    );

    expect(html).toContain("Não há sugestões por decidir");
    expect(html).not.toContain("Sugestão validada");
    expect(html).not.toContain(value);
  });

  it("shows no confirmation to someone who is not a guard", async () => {
    vi.mocked(listMatchSuggestions).mockResolvedValue(null);

    const html = await open(`/portaria/sugestoes?validada=${CODE}`);

    expect(html).toContain("Só os vigilantes da portaria veem as sugestões");
    expect(html).not.toContain(CODE);
  });
});

describe("deciding a suggestion", () => {
  it("asks for a reason before rejecting, without calling the api", async () => {
    const form = new FormData();
    form.set("id", "s1");
    form.set("decision", "reject");
    form.set("reason", "  ");

    expect(await decide({}, form)).toEqual({
      error: expect.stringContaining("Diz porque não corresponde"),
    });
    expect(decideMatchSuggestion).not.toHaveBeenCalled();
  });
});
