import { createKernel } from "@ohrapif/framework";
import { appConfig } from "./config.ts";

const kernel = createKernel(appConfig);

kernel.listen().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
