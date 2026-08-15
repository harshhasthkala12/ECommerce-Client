import { Box, MapPin } from "lucide-react";

export function DeliveryInfo() {
  return (
    <section
      aria-labelledby="delivery-title"
      className="bg-muted/60 grid gap-8 rounded-2xl p-6 sm:grid-cols-2 sm:p-8"
    >
      <div>
        <MapPin aria-hidden className="size-5" />
        <h2 id="delivery-title" className="mt-4 font-medium">
          Delivery, thoughtfully handled
        </h2>
        <p className="text-muted-foreground mt-2 text-sm leading-6">
          Dispatch timing is confirmed with your order. Personalized pieces may
          need additional crafting time.
        </p>
      </div>
      <div>
        <Box aria-hidden className="size-5" />
        <h2 className="mt-4 font-medium">Made for gifting</h2>
        <p className="text-muted-foreground mt-2 text-sm leading-6">
          Every order is carefully inspected and presented in protective premium
          packaging.
        </p>
      </div>
    </section>
  );
}
