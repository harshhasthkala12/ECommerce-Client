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

test("SKU-only customized cart reaches real Nest /orders and snapshots the correct variants without migration", async () => {
  const { Test } = require(
    path.join(serverRoot, "node_modules/@nestjs/testing"),
  );
  const { ConfigService } = require(
    path.join(serverRoot, "node_modules/@nestjs/config"),
  );
  const { getModelToken } = require(
    path.join(serverRoot, "node_modules/@nestjs/mongoose"),
  );
  const { model } = require(path.join(serverRoot, "node_modules/mongoose"));
  const { OrderSchema } = backend("modules/orders/schemas/order.schema");
  const { Product } = backend("modules/product/schemas/product.schema");
  const { OrderController } = backend(
    "modules/orders/controllers/order.controller",
  );
  const { OrderService } = backend("modules/orders/services/order.service");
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
  const testModule = await Test.createTestingModule({
    controllers: [OrderController],
    providers: [
      OrderService,
      OrderAccessService,
      {
        provide: ConfigService,
        useValue: new ConfigService({
          orderAccessSecret: "sku-test-secret-not-for-production-123456789",
          orderPricing: { shippingFeePaise: 5000, discountPaise: 1000 },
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
      subtotal: 214600,
      shippingFee: 5000,
      discount: 1000,
      grandTotal: 218600,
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
  } finally {
    await app.close();
  }
});
