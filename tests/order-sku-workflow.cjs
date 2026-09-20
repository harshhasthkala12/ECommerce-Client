/* Real frontend -> HTTP -> Nest DTO/service/schema/mapper. No live database writes. */
/* eslint-disable @typescript-eslint/no-require-imports */
const assert = require("node:assert/strict");
const path = require("node:path");
const { test } = require("node:test");
const { loader } = require("./checkout-regression.cjs");
const serverRoot = path.resolve(__dirname, "../../server");
require(path.join(serverRoot, "node_modules/reflect-metadata"));
require(path.join(serverRoot, "node_modules/ts-node")).register({
  project: path.join(serverRoot, "tsconfig.json"),
  transpileOnly: true,
  compilerOptions: {
    module: "commonjs",
    moduleResolution: "node",
    resolvePackageJsonExports: false,
  },
});
const backend = (file) => require(path.join(serverRoot, "src", file));

test("SKU-only customized cart reaches real Nest /orders and snapshots the correct variants without migration", async (t) => {
  const { Test } = require(
    path.join(serverRoot, "node_modules/@nestjs/testing"),
  );
  const { ConfigService } = require(
    path.join(serverRoot, "node_modules/@nestjs/config"),
  );
  const { getModelToken, getConnectionToken } = require(
    path.join(serverRoot, "node_modules/@nestjs/mongoose"),
  );
  const { model } = require(path.join(serverRoot, "node_modules/mongoose"));
  const { OrderSchema } = backend("modules/orders/schemas/order.schema");
  const { Product } = backend("modules/product/schemas/product.schema");
  const { OrderController } = backend(
    "modules/orders/controllers/order.controller",
  );
  const { OrderService } = backend("modules/orders/services/order.service");
  const { OrderDiscountService } = backend(
    "modules/orders/services/order-discount.service",
  );
  const { OrderAccessService } = backend(
    "modules/orders/services/order-access.service",
  );
  const { OrderRepository } = backend(
    "modules/orders/repositories/order.repository",
  );
  const { CustomerService } = backend(
    "modules/customers/services/customer.service",
  );
  const { GlobalValidationPipe } = backend(
    "common/pipes/global-validation.pipe",
  );
  const { ResponseInterceptor } = backend(
    "common/interceptors/response.interceptor",
  );
  const { AllExceptionsFilter } = backend(
    "common/filters/all-exceptions.filter",
  );
  const orderModel = model("FrontendSkuWorkflowOrder", OrderSchema);
  const uploaded = "https://images.example.test/custom.png";
  const products = [599, 349].map((price, index) => ({
    _id: "507f1f77bcf86cd79943901" + index,
    productId: "legacy-" + index,
    slug: "sku-product-" + index,
    name: "Base name is not the variant name",
    status: "active",
    pricing: 9999,
    isAvailable: true,
    images: [],
    customization: { text: true, images: true, spotifyLink: true },
    variants: [
      {
        sku: "HHK-267-00" + (index + 1),
        name: "Selected option " + index,
        price,
        attributes: { size: "XL", color: "Black" },
        ...(index === 0
          ? { imageUrl: "https://images.example.test/variant.png" }
          : {}),
        isActive: true,
      },
    ],
  }));
  const saved = [];
  const lookups = [];
  const repository = {
    findByIdempotency: async (scope, key) =>
      saved.find(
        (order) =>
          order.accessTokenHash === scope && order.idempotencyKeyHash === key,
      ) ?? null,
    create: async (data) => {
      const order = new orderModel({
        ...data,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      await order.validate();
      saved.push(order.toObject({ flattenMaps: true }));
      return order;
    },
  };
  const productModel = {
    find: (filter) => {
      lookups.push(filter);
      const query = {
        select: () => query,
        lean: () => query,
        exec: async () => products,
      };
      return query;
    },
  };
  let discountRecord = {
    discountId: "DISC-0001",
    title: "TEAMHHK3176",
    discountMode: "FLAT",
    discountType: "PERCENTAGE",
    value: 50,
    status: "ACTIVE",
    startAt: new Date(Date.now() - 60000),
    endAt: new Date(Date.now() + 3600000),
    internalNotes: "Do not expose admin data",
  };
  const discountConnection = {
    collection: (name) => {
      assert.equal(name, "discounts");
      return {
        findOne: async ({ title }, options) => {
          assert.deepEqual(options.collation, { locale: "simple" });
          return title === discountRecord.title ? discountRecord : null;
        },
      };
    },
  };
  const testModule = await Test.createTestingModule({
    controllers: [OrderController],
    providers: [
      OrderService,
      OrderAccessService,
      OrderDiscountService,
      { provide: getConnectionToken(), useValue: discountConnection },
      {
        provide: ConfigService,
        useValue: new ConfigService({
          orderAccessSecret: "sku-test-secret-not-for-production-123456789",
        }),
      },
      { provide: OrderRepository, useValue: repository },
      { provide: CustomerService, useValue: { addOrder: async () => {} } },
      { provide: getModelToken(Product.name), useValue: productModel },
    ],
  }).compile();
  const app = testModule.createNestApplication();
  app.useGlobalPipes(new GlobalValidationPipe());
  app.useGlobalInterceptors(new ResponseInterceptor());
  app.useGlobalFilters(new AllExceptionsFilter());
  await app.listen(0, "127.0.0.1");
  try {
    delete global.window;
    const load = loader({
      "@/services/product": {
        productService: {
          getProductBySlug: async (slug) => ({
            data: { data: products.find((product) => product.slug === slug) },
          }),
        },
      },
      "@/config": { env: { apiUrl: await app.getUrl(), apiTimeoutMs: 5000 } },
      "@/lib/firebase/auth": { getFirebaseIdToken: async () => null },
    });
    const cart = load("@/features/cart/store/cart-slice");
    const { createCartItem } = load("@/features/cart/store/cart-item");
    let state = cart.cartReducer(undefined, { type: "init" });
    for (const [index, text] of ["John", "Rahul"].entries()) {
      const line = createCartItem(products[0], products[0].variants[0], {
        text,
        images: index === 0 ? [uploaded] : [],
        spotifyLink: "",
      });
      line.quantity = index + 1;
      state = cart.cartReducer(state, cart.addItem(line));
    }
    state = cart.cartReducer(
      state,
      cart.addItem(createCartItem(products[1], products[1].variants[0])),
    );
    assert.equal(state.items.length, 3);
    assert.notEqual(state.items[0].id, state.items[1].id);
    const items = await load(
      "@/features/checkout/checkout-customization",
    ).prepareOrderItems(
      state.items,
      "session",
      () => assert.fail("Do not re-upload"),
      () => {},
    );
    const address = {
      fullName: "Test Buyer",
      phone: "+919876543210",
      addressLine1: "Test Street",
      city: "Delhi",
      state: "Delhi",
      postalCode: "110001",
      country: "IN",
    };
    const payload = {
      items,
      customer: { name: address.fullName, phone: address.phone },
      shipping: address,
      paymentMethod: "cod",
    };
    const key = crypto.randomUUID();
    const service = load("@/services/order/order.service").orderService;
    const first = await service.createOrder(payload, key);
    assert.equal(saved.length, 1);
    assert.deepEqual(lookups, [
      {
        "variants.sku": {
          $in: products.map((product) => product.variants[0].sku),
        },
      },
    ]);
    assert.deepEqual(
      first.order.items.map((item) => item.variantSnapshot.sku),
      ["HHK-267-001", "HHK-267-001", "HHK-267-002"],
    );
    assert.deepEqual(
      first.order.items.map((item) => item.customization?.text),
      ["John", "Rahul", undefined],
    );
    assert.equal(first.order.items[0].customization.image, uploaded);
    assert.equal(
      first.order.items[0].variantSnapshot.imageUrl,
      products[0].variants[0].imageUrl,
    );
    assert.equal("imageUrl" in first.order.items[2].variantSnapshot, false);
    assert.equal("variantId" in first.order.items[0].variantSnapshot, false);
    assert.equal(
      first.order.items[2].variantSnapshot.name,
      "Selected option 1",
    );
    assert.deepEqual(first.order.pricing, {
      currency: "INR",
      subtotal: 2146,
      shippingFee: 0,
      discount: 0,
      grandTotal: 2146,
    });
    assert.deepEqual(await service.createOrder(payload, key), first);
    assert.equal(saved.length, 1);
    assert.equal(lookups.length, 1);
    await assert.rejects(
      service.createOrder(
        {
          ...payload,
          items: [{ ...items[0], customization: { text: "Changed" } }],
        },
        key,
      ),
      (error) => error.status === 409,
    );
    await t.test(
      "rupees in API equal validated persisted snapshots and shipping at 998/999",
      async () => {
        for (const [price, quantity, subtotal, shippingFee] of [
          [349, 1, 349, 40],
          [349, 2, 698, 40],
          [599, 1, 599, 40],
          [998, 1, 998, 40],
          [999, 1, 999, 0],
        ]) {
          products[0].variants[0].price = price;
          const response = await service.createOrder(
            {
              ...payload,
              items: [{ variantSku: products[0].variants[0].sku, quantity }],
            },
            crypto.randomUUID(),
          );
          assert.equal(response.order.items[0].variantSnapshot.price, price);
          assert.deepEqual(response.order.pricing, {
            currency: "INR",
            subtotal,
            shippingFee,
            discount: 0,
            grandTotal: subtotal + shippingFee,
          });
          assert.deepEqual(saved.at(-1).pricing, response.order.pricing);
        }
        products[0].variants[0].price = 599;
      },
    );
    await t.test(
      "real validation endpoint rejects exact code/status/date errors and client amounts",
      async () => {
        const request = {
          discountCode: discountRecord.title,
          checkoutSessionId: crypto.randomUUID(),
          items: [{ variantSku: products[0].variants[0].sku, quantity: 1 }],
        };
        await assert.rejects(
          service.validateDiscount({
            ...request,
            discountCode: request.discountCode.toLowerCase(),
          }),
          (error) =>
            error.status === 400 && error.message === "Invalid discount code",
        );
        for (const [status, message] of [
          ["STOPPED", "This discount code is inactive"],
          ["EXPIRED", "This discount has expired"],
          ["SCHEDULED", "This discount is not active yet"],
        ]) {
          discountRecord.status = status;
          await assert.rejects(
            service.validateDiscount(request),
            (error) => error.status === 400 && error.message === message,
          );
        }
        discountRecord.status = "ACTIVE";
        const end = discountRecord.endAt;
        discountRecord.endAt = new Date(Date.now() - 60000);
        await assert.rejects(
          service.validateDiscount(request),
          (error) =>
            error.status === 400 &&
            error.message === "This discount is unavailable",
        );
        discountRecord.endAt = end;
        await assert.rejects(
          service.validateDiscount({ ...request, discount: 500 }),
          (error) => error.status === 400,
        );
        await assert.rejects(
          service.validateDiscount({ ...request, discountCode: 123 }),
          (error) => error.status === 400,
        );
      },
    );
    for (const [discountMode, discountType, value] of [
      ["FLAT", "AMOUNT", 100],
      ["FLAT", "PERCENTAGE", 50],
      ["UPTO", "AMOUNT", 200],
      ["UPTO", "PERCENTAGE", 50],
    ]) {
      await t.test(
        `${discountMode} ${discountType}: authoritative quote survives submission and idempotent retry`,
        async () => {
          discountRecord = {
            ...discountRecord,
            discountMode,
            discountType,
            value,
            status: "ACTIVE",
          };
          const request = {
            discountCode: discountRecord.title,
            checkoutSessionId: crypto.randomUUID(),
            items: [{ variantSku: products[0].variants[0].sku, quantity: 1 }],
          };
          const quote = await service.validateDiscount(request);
          assert.deepEqual(await service.validateDiscount(request), quote);
          if (discountMode === "FLAT")
            assert.equal(
              quote.pricing.discount,
              discountType === "AMOUNT" ? 100 : 299,
            );
          else
            assert.ok(
              quote.pricing.discount >= 0 &&
                quote.pricing.discount <=
                  (discountType === "AMOUNT" ? 200 : 299),
            );
          const discounted = {
            ...payload,
            items: [
              {
                ...request.items[0],
                customization: { text: "  John  ", image: uploaded },
              },
            ],
            discountCode: request.discountCode,
            discountQuote: quote.discountQuote,
          };
          const retryKey = crypto.randomUUID();
          const before = saved.length;
          const response = await service.createOrder(discounted, retryKey);
          assert.deepEqual(response.order.pricing, quote.pricing);
          assert.deepEqual(saved.at(-1).pricing, quote.pricing);
          assert.deepEqual(
            response.order.appliedDiscount,
            quote.appliedDiscount,
          );
          assert.deepEqual(
            response.order.items[0].customization,
            discounted.items[0].customization,
          );
          assert.equal(
            response.order.pricing.grandTotal,
            response.order.pricing.subtotal +
              response.order.pricing.shippingFee -
              response.order.pricing.discount,
          );
          assert.deepEqual(Object.keys(response.order.appliedDiscount).sort(), [
            "discountId",
            "discountMode",
            "discountType",
            "title",
            "value",
          ]);
          discountRecord.status = "STOPPED";
          assert.deepEqual(
            await service.createOrder(discounted, retryKey),
            response,
          );
          assert.equal(saved.length, before + 1);
          discountRecord.status = "ACTIVE";
          const invalidQuote =
            quote.discountQuote.slice(0, -1) +
            (quote.discountQuote.endsWith("A") ? "B" : "A");
          await assert.rejects(
            service.createOrder(
              { ...discounted, discountQuote: invalidQuote },
              crypto.randomUUID(),
            ),
            (error) =>
              error.status === 400 &&
              error.details?.errorCode === "DISCOUNT_QUOTE_INVALID",
          );
          assert.equal(saved.length, before + 1);
        },
      );
    }
  } finally {
    await app.close();
  }
});
