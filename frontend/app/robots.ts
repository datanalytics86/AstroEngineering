import type { MetadataRoute } from "next";

/** Sitio privado: ningún buscador debe indexarlo. */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", disallow: "/" } };
}
