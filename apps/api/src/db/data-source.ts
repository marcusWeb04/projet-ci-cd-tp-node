import { DataSource, buildConnectionString } from "@ohrapif/framework";
import { appConfig } from "../config.ts";

export const dataSource = new DataSource({
  connectionString: buildConnectionString(appConfig.database),
});
