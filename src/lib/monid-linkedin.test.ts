import { describe, expect, it, vi } from "vitest";
import {
  linkedInProfileUrl,
  lookupLinkedIn,
  MonidError,
  parseSearch,
  searchLinkedIn,
} from "./monid-linkedin";

const URL_IN = "https://www.linkedin.com/in/jordan-lee";

const FREE_PRICE = { type: "PER_CALL", amount: { currency: "USD", value: 0 } };

const FREE_SPEC = {
  provider: "sft",
  endpoint: "/free/linkedin/enrich",
  method: "POST",
  tags: ["free"],
  price: FREE_PRICE,
  input: {
    bodyType: "json",
    body: {
      type: "object",
      properties: { url: { type: "string" } },
      required: ["url"],
    },
  },
};

// Actual run shape: top-level provider/endpoint/price, providerResponse,
// status, output, optional cost/billing.
const RUN_OK = {
  status: "COMPLETED",
  provider: "sft",
  endpoint: "/free/linkedin/enrich",
  price: FREE_PRICE,
  providerResponse: { httpStatus: 200 },
  cost: { value: 0, currency: "USD" },
  output: {
    name: "Jordan Lee",
    headline: "Head of Growth at Northwind",
    linkedinUrl: "https://www.linkedin.com/in/jordan-lee?trk=public",
  },
};

function mockSend(...bodies: unknown[]) {
  const send = vi.fn(async (url: string, init?: RequestInit) => {
    void url;
    void init;
    const body = bodies.shift();
    return new Response(JSON.stringify(body), { status: 200 });
  });
  return send;
}

async function expectKind(promise: Promise<unknown>, kind: string) {
  await expect(promise).rejects.toMatchObject({ kind });
}

describe("linkedInProfileUrl", () => {
  it("canonicalizes valid person URLs and strips query/fragment", () => {
    expect(linkedInProfileUrl("https://linkedin.com/in/jordan-lee")).toBe(URL_IN);
    expect(linkedInProfileUrl("https://www.linkedin.com/in/jordan-lee/")).toBe(URL_IN);
    expect(linkedInProfileUrl(" https://www.linkedin.com/in/jordan-lee?trk=pub#top ")).toBe(URL_IN);
  });

  it("rejects non-person URLs, spoofed hosts, credentials and ports", () => {
    expect(linkedInProfileUrl("http://www.linkedin.com/in/jordan-lee")).toBeNull();
    expect(linkedInProfileUrl("https://linkedin.com.evil.com/in/jordan-lee")).toBeNull();
    expect(linkedInProfileUrl("https://www.linkedin.com/company/northwind")).toBeNull();
    expect(linkedInProfileUrl("https://www.linkedin.com/in/jordan-lee/details")).toBeNull();
    expect(linkedInProfileUrl("https://www.linkedin.com/in/")).toBeNull();
    expect(linkedInProfileUrl("https://user:pw@www.linkedin.com/in/jordan-lee")).toBeNull();
    expect(linkedInProfileUrl("https://www.linkedin.com:8443/in/jordan-lee")).toBeNull();
    expect(linkedInProfileUrl("https://www.linkedin.com/in/../in/jordan-lee")).toBeNull();
    expect(linkedInProfileUrl("not a url")).toBeNull();
    expect(linkedInProfileUrl(42)).toBeNull();
  });
});

describe("lookupLinkedIn", () => {
  it("inspects then runs the free tool and returns name, hook and zero cost", async () => {
    const send = mockSend(FREE_SPEC, RUN_OK);
    const result = await lookupLinkedIn(URL_IN, "test-key", send as unknown as typeof fetch);

    expect(result).toEqual({
      name: "Jordan Lee",
      hook: "Head of Growth at Northwind",
      costUsd: 0,
    });

    expect(send).toHaveBeenCalledTimes(2);
    const [inspectUrl, inspectInit] = send.mock.calls[0] as unknown as [string, RequestInit];
    const [runUrl, runInit] = send.mock.calls[1] as unknown as [string, RequestInit];
    expect(inspectUrl).toBe("https://api.monid.ai/v1/inspect");
    expect(runUrl).toBe("https://api.monid.ai/v1/run");
    for (const init of [inspectInit, runInit]) {
      expect(init.method).toBe("POST");
      expect((init.headers as Record<string, string>).authorization).toBe("Bearer test-key");
      expect(init.redirect).toBe("error");
      expect(init.cache).toBe("no-store");
    }
    expect(JSON.parse(inspectInit.body as string)).toEqual({
      provider: "sft",
      endpoint: "/free/linkedin/enrich",
    });
    expect(JSON.parse(runInit.body as string)).toEqual({
      provider: "sft",
      endpoint: "/free/linkedin/enrich",
      input: { body: { url: URL_IN } },
      maxCost: 0,
    });
  });

  it("sends the canonical URL with no query string when given one", async () => {
    const send = mockSend(FREE_SPEC, RUN_OK);
    await lookupLinkedIn(
      "https://linkedin.com/in/jordan-lee?utm_source=x",
      "k",
      send as unknown as typeof fetch,
    );
    const runInit = send.mock.calls[1][1] as RequestInit;
    expect(JSON.parse(runInit.body as string).input.body.url).toBe(URL_IN);
  });

  it("reports costUsd null when neither cost field is present", async () => {
    const { cost, ...run } = RUN_OK;
    void cost;
    const send = mockSend(FREE_SPEC, run);
    const result = await lookupLinkedIn(URL_IN, "k", send as unknown as typeof fetch);
    expect(result.costUsd).toBeNull();
  });

  it("accepts the deprecated MICRO_DOLLAR billing report at zero", async () => {
    const { cost, ...run } = RUN_OK;
    void cost;
    const send = mockSend(FREE_SPEC, {
      ...run,
      billing: { reportedCost: { value: 0, currency: "USD", unit: "MICRO_DOLLAR" } },
    });
    const result = await lookupLinkedIn(URL_IN, "k", send as unknown as typeof fetch);
    expect(result.costUsd).toBe(0);
  });

  it("fails closed when the inspected tool is not the exact free enrich", async () => {
    const cases: Record<string, unknown>[] = [
      { ...FREE_SPEC, provider: "other" },
      { ...FREE_SPEC, endpoint: "/paid/linkedin/enrich" },
      { ...FREE_SPEC, method: "GET" },
      { ...FREE_SPEC, tags: [] },
      { ...FREE_SPEC, price: { type: "PER_CALL", amount: { currency: "USD", value: 1 } } },
      { ...FREE_SPEC, price: { type: "TIERED", amount: { currency: "USD", value: 0 } } },
      { ...FREE_SPEC, price: { ...FREE_PRICE, tiers: [] } },
      { ...FREE_SPEC, price: { type: "PER_CALL", amount: { currency: "USD", value: 0, note: "x" } } },
      { ...FREE_SPEC, input: { bodyType: "form", body: FREE_SPEC.input.body } },
      {
        ...FREE_SPEC,
        input: {
          bodyType: "json",
          body: { type: "object", properties: { url: { type: "number" } }, required: ["url"] },
        },
      },
      {
        ...FREE_SPEC,
        input: {
          bodyType: "json",
          body: {
            type: "object",
            properties: { url: { type: "string" }, depth: { type: "string" } },
            required: ["url"],
          },
        },
      },
      {
        ...FREE_SPEC,
        input: {
          bodyType: "json",
          body: { type: "object", properties: FREE_SPEC.input.body.properties, required: ["url", "depth"] },
        },
      },
      {
        ...FREE_SPEC,
        input: { ...FREE_SPEC.input, query: { type: "object", required: ["apiKey"] } },
      },
      {
        ...FREE_SPEC,
        input: { ...FREE_SPEC.input, query: { type: "object", properties: { q: { type: "string" } } } },
      },
    ];
    for (const spec of cases) {
      const send = mockSend(spec);
      await expectKind(lookupLinkedIn(URL_IN, "k", send as unknown as typeof fetch), "mismatch");
      expect(send).toHaveBeenCalledTimes(1); // never reaches run
    }
  });

  it("fails closed on malformed runs", async () => {
    const badRuns: Record<string, unknown>[] = [
      { ...RUN_OK, status: "completed" }, // wrong case
      { ...RUN_OK, provider: "other" },
      { ...RUN_OK, endpoint: "/free/twitter/enrich" },
      { ...RUN_OK, price: { type: "PER_CALL", amount: { currency: "USD", value: 5 } } },
      { ...RUN_OK, providerResponse: undefined },
      { ...RUN_OK, providerResponse: { httpStatus: 500 } },
      { ...RUN_OK, cost: { value: 1, currency: "USD" } },
      { ...RUN_OK, cost: { value: 0, currency: "EUR" } },
      { ...RUN_OK, cost: "free" },
      {
        ...RUN_OK,
        billing: { reportedCost: { value: 500, currency: "USD", unit: "CENT" } },
      },
      {
        ...RUN_OK,
        billing: { reportedCost: { value: 0, currency: "USD", unit: "YOCTO" } },
      },
      {
        ...RUN_OK,
        output: { ...RUN_OK.output, linkedinUrl: "https://www.linkedin.com/in/someone-else" },
      },
      {
        ...RUN_OK,
        output: { ...RUN_OK.output, linkedinUrl: "not a url" },
      },
      { ...RUN_OK, output: { headline: "", bio: "long text but no usable identity" } },
    ];
    for (const run of badRuns) {
      const send = mockSend(FREE_SPEC, run);
      await expect(lookupLinkedIn(URL_IN, "k", send as unknown as typeof fetch)).rejects.toBeInstanceOf(
        MonidError,
      );
    }
  });

  it("maps quota, blocked runs and unavailable responses to safe errors", async () => {
    const quota = vi.fn(async () => new Response("{}", { status: 429 }));
    await expectKind(lookupLinkedIn(URL_IN, "k", quota as unknown as typeof fetch), "quota");
    expect(quota).toHaveBeenCalledTimes(1); // no retry

    const blocked = mockSend(FREE_SPEC, { ...RUN_OK, status: "BLOCKED" });
    await expectKind(lookupLinkedIn(URL_IN, "k", blocked as unknown as typeof fetch), "blocked");

    const profile404 = mockSend(FREE_SPEC, { ...RUN_OK, providerResponse: { httpStatus: 404 } });
    await expectKind(lookupLinkedIn(URL_IN, "k", profile404 as unknown as typeof fetch), "not_found");

    const http404 = vi.fn(async () => new Response("{}", { status: 404 }));
    await expectKind(lookupLinkedIn(URL_IN, "k", http404 as unknown as typeof fetch), "not_found");

    const down = vi.fn(async () => new Response("{}", { status: 502 }));
    await expectKind(lookupLinkedIn(URL_IN, "k", down as unknown as typeof fetch), "unavailable");
    expect(down).toHaveBeenCalledTimes(1); // no retry
  });

  it("builds the hook from title + company when there is no headline", async () => {
    const send = mockSend(FREE_SPEC, {
      ...RUN_OK,
      output: {
        name: "Jordan Lee",
        headline: null,
        title: "Head of Growth",
        company: "Northwind",
      },
    });
    const result = await lookupLinkedIn(URL_IN, "k", send as unknown as typeof fetch);
    expect(result.hook).toBe("Head of Growth at Northwind");
  });

  it("fails closed without an API key and never calls out", async () => {
    const send = vi.fn();
    await expect(lookupLinkedIn(URL_IN, "", send as unknown as typeof fetch)).rejects.toBeInstanceOf(
      MonidError,
    );
    expect(send).not.toHaveBeenCalled();
  });
});

const SEARCH_SPEC = {
  provider: "sft",
  endpoint: "/free/linkedin/search",
  method: "POST",
  tags: ["free"],
  price: FREE_PRICE,
  input: {
    bodyType: "json",
    body: {
      type: "object",
      properties: {
        title: { type: "string", minLength: 1, maxLength: 120 },
        company: { type: "string", minLength: 1, maxLength: 120 },
        location: { type: "string", minLength: 1, maxLength: 120 },
        keywords: { type: "string", minLength: 1, maxLength: 200 },
        limit: { type: "integer", minimum: 1, maximum: 10, default: 10 },
      },
      additionalProperties: false,
    },
  },
};

const SEARCH_RUN_OK = {
  status: "COMPLETED",
  provider: "sft",
  endpoint: "/free/linkedin/search",
  price: FREE_PRICE,
  providerResponse: { httpStatus: 200 },
  cost: { value: 0, currency: "USD" },
  output: {
    people: [
      {
        name: "Mira Shah",
        title: "Head of Growth",
        company: "Fieldwork",
        location: "San Francisco",
        headline: "Head of Growth at Fieldwork | Product-led acquisition",
        linkedinUrl: "https://www.linkedin.com/in/mira-shah?utm_source=x",
      },
      "not a record",
      {
        name: "Jordan Lee",
        title: "Head of Growth",
        company: "Northwind",
        location: "San Francisco",
        headline: "Head of Growth at Northwind | Developer onboarding",
        linkedinUrl: "https://www.linkedin.com/in/jordan-lee",
      },
      {
        name: "Jordan Lee Copy",
        title: "Head of Growth",
        company: "Northwind",
        location: "SF",
        headline: "duplicate row",
        linkedinUrl: "https://www.linkedin.com/in/JORDAN-LEE/",
      },
      { name: "", title: "Head of Growth", company: "Ghost", linkedinUrl: "https://www.linkedin.com/in/ghost" },
      { name: "No Url", title: "Head of Growth", company: "Ghost", linkedinUrl: "https://evil.example/in/x" },
    ],
  },
};

describe("parseSearch", () => {
  it("accepts valid filters and defaults limit to 5", () => {
    expect(parseSearch({ title: "Head of Growth", location: "SF" })).toEqual({
      title: "Head of Growth",
      location: "SF",
      limit: 5,
    });
    expect(parseSearch({ keywords: "plg", limit: 3 })).toEqual({ keywords: "plg", limit: 3 });
  });

  it("rejects missing filters, extra keys and bad limits", () => {
    expect(parseSearch(null)).toBeNull();
    expect(parseSearch({})).toBeNull();
    expect(parseSearch({ limit: 5 })).toBeNull(); // no actual filter
    expect(parseSearch({ title: "x", priority: "y" })).toBeNull();
    expect(parseSearch({ title: "x", limit: 11 })).toBeNull();
    expect(parseSearch({ title: "x", limit: 0 })).toBeNull();
    expect(parseSearch({ title: "x", limit: 2.5 })).toBeNull();
    expect(parseSearch({ title: 42 })).toBeNull();
    expect(parseSearch({ title: "" })).toBeNull();
  });
});

describe("searchLinkedIn", () => {
  const FILTERS = { title: "Head of Growth", location: "San Francisco", limit: 5 };

  it("inspects, runs once and returns deduped display-safe people", async () => {
    const send = mockSend(SEARCH_SPEC, SEARCH_RUN_OK);
    const { people, costUsd } = await searchLinkedIn(FILTERS, "k", send as unknown as typeof fetch);

    expect(costUsd).toBe(0);
    expect(people).toHaveLength(2);
    expect(people[0]).toEqual({
      name: "Mira Shah",
      title: "Head of Growth",
      company: "Fieldwork",
      location: "San Francisco",
      headline: "Head of Growth at Fieldwork | Product-led acquisition",
      url: "https://www.linkedin.com/in/mira-shah", // tracking stripped
    });
    expect(people[1].url).toBe("https://www.linkedin.com/in/jordan-lee");

    const runInit = send.mock.calls[1][1] as RequestInit;
    expect(JSON.parse(runInit.body as string)).toEqual({
      provider: "sft",
      endpoint: "/free/linkedin/search",
      input: { body: { title: "Head of Growth", location: "San Francisco", limit: 5 } },
      maxCost: 0,
    });
  });

  it("caps results at limit", async () => {
    const send = mockSend(SEARCH_SPEC, SEARCH_RUN_OK);
    const { people } = await searchLinkedIn({ ...FILTERS, limit: 1 }, "k", send as unknown as typeof fetch);
    expect(people).toHaveLength(1);
  });

  it("fails closed on a mutated or paid search schema without running", async () => {
    const badSpecs = [
      { ...SEARCH_SPEC, endpoint: "/paid/linkedin/search" },
      { ...SEARCH_SPEC, price: { type: "PER_CALL", amount: { currency: "USD", value: 1 } } },
      {
        ...SEARCH_SPEC,
        input: {
          bodyType: "json",
          body: { ...SEARCH_SPEC.input.body, properties: { ...SEARCH_SPEC.input.body.properties, geo: { type: "string" } } },
        },
      },
      {
        ...SEARCH_SPEC,
        input: {
          bodyType: "json",
          body: { ...SEARCH_SPEC.input.body, required: ["title"] },
        },
      },
      {
        ...SEARCH_SPEC,
        input: {
          bodyType: "json",
          body: {
            ...SEARCH_SPEC.input.body,
            properties: { ...SEARCH_SPEC.input.body.properties, limit: { type: "integer", minimum: 1, maximum: 100 } },
          },
        },
      },
    ];
    for (const spec of badSpecs) {
      const send = mockSend(spec);
      await expectKind(searchLinkedIn(FILTERS, "k", send as unknown as typeof fetch), "mismatch");
      expect(send).toHaveBeenCalledTimes(1);
    }
  });

  it("rejects a run for a different endpoint or with no usable rows", async () => {
    const wrongTool = mockSend(SEARCH_SPEC, { ...SEARCH_RUN_OK, endpoint: "/free/linkedin/enrich" });
    await expectKind(searchLinkedIn(FILTERS, "k", wrongTool as unknown as typeof fetch), "mismatch");

    const empty = mockSend(SEARCH_SPEC, { ...SEARCH_RUN_OK, output: { people: [] } });
    await expectKind(searchLinkedIn(FILTERS, "k", empty as unknown as typeof fetch), "not_found");

    const noList = mockSend(SEARCH_SPEC, { ...SEARCH_RUN_OK, output: {} });
    await expectKind(searchLinkedIn(FILTERS, "k", noList as unknown as typeof fetch), "mismatch");
  });

  it("revalidates caller filters before any request", async () => {
    const send = vi.fn();
    await expectKind(
      searchLinkedIn({ title: "Head of Growth", limit: 0 }, "k", send as unknown as typeof fetch),
      "mismatch",
    );
    await expectKind(
      searchLinkedIn({ limit: 5 } as never, "k", send as unknown as typeof fetch),
      "mismatch",
    );
    expect(send).not.toHaveBeenCalled();
  });
});
