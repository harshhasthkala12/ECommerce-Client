export type DataLayerEvent = {
  event?: string;
  [key: string]: unknown;
};

type DataLayerWindow = Window & {
  dataLayer?: DataLayerEvent[];
};

const META_PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID?.trim();

const META_EVENT_NAMES: Record<string, string> = {
  page_view: "PageView",
  view_item: "ViewContent",
  search: "Search",
  add_to_cart: "AddToCart",
  begin_checkout: "InitiateCheckout",
  add_payment_info: "AddPaymentInfo",
  generate_lead: "Lead",
  sign_up: "CompleteRegistration",
  purchase: "Purchase",
};

function metaEventFor(event: DataLayerEvent): DataLayerEvent | null {
  if (!META_PIXEL_ID || !/^\d+$/.test(META_PIXEL_ID) || !event.event)
    return null;
  const name = META_EVENT_NAMES[event.event];
  if (!name) return null;

  // Only an origin is safe across payment return URLs, searches and ad links.
  // GTM must use this value for any URL it sends; the standard browser Pixel
  // may still collect document.location independently of event parameters.
  const origin = window.location?.origin;
  if (!origin || !/^https?:\/\//.test(origin)) return null;

  const ecommerce = event.ecommerce;
  const data =
    ecommerce && typeof ecommerce === "object" && !Array.isArray(ecommerce)
      ? (ecommerce as Record<string, unknown>)
      : {};
  const items = Array.isArray(data.items) ? data.items : [];
  const contents = items.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const record = item as Record<string, unknown>;
    if (typeof record.item_id !== "string" || !record.item_id) return [];
    return [{
      id: record.item_id,
      quantity:
        typeof record.quantity === "number" && record.quantity > 0
          ? record.quantity
          : 1,
    }];
  });
  const parameters: Record<string, unknown> = {};
  if (contents.length) {
    parameters.content_type = "product";
    parameters.content_ids = contents.map((item) => item.id);
    parameters.contents = contents;
  }
  if (typeof data.value === "number" && Number.isFinite(data.value))
    parameters.value = data.value;
  if (typeof data.currency === "string" && /^[A-Z]{3}$/.test(data.currency))
    parameters.currency = data.currency;

  return {
    event: "meta_pixel_event",
    meta_pixel_id: META_PIXEL_ID,
    meta_event_name: name,
    meta_event_params: parameters,
    meta_page_url: `${origin}/`,
    ...(name === "Purchase" && typeof data.event_id === "string"
      ? { meta_event_id: data.event_id }
      : {}),
  };
}

/** Queues an event until GTM is ready and safely no-ops during SSR. */
export function pushEvent(event: DataLayerEvent): void {
  if (typeof window === "undefined") return;

  const browserWindow = window as DataLayerWindow;
  if (!Array.isArray(browserWindow.dataLayer)) browserWindow.dataLayer = [];
  browserWindow.dataLayer.push(event);
  const metaEvent = metaEventFor(event);
  if (metaEvent) browserWindow.dataLayer.push(metaEvent);
}
