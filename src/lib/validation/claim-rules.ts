import {
  useGroups,
  type CustomerConstraints,
  type EvaluatedClaim,
  type Product,
  type RecommendationClaim,
} from "@/lib/domain";
import { checkProhibitedLanguage } from "./prohibited-language";
import { isCriticalField } from "./schemas";

function normalizeString(val: unknown): string {
  if (val === null || val === undefined) return "";
  return String(val).trim().toLowerCase();
}

const genderFits = ["men", "women", "unisex"] as const;
const stockStatuses = ["in_stock", "low_stock", "out_of_stock"] as const;
const attributeLevels = ["low", "medium", "high", "unknown"] as const;
const ankleProfiles = ["low", "mid", "high", "unknown"] as const;

function isAllowedEnumValue(value: string, allowed: readonly string[]): boolean {
  return allowed.includes(value);
}


export function evaluateSingleClaim(
  claim: RecommendationClaim,
  product: Product | undefined,
  constraints?: CustomerConstraints
): EvaluatedClaim {

  const textSafety = checkProhibitedLanguage(claim.text);
  if (textSafety.prohibited) {
    return {
      ...claim,
      verdict: "contradicted",
      critical: true,
      weight: 2.0,
      evidenceValue: null,
      reason: `Violates safety policy: ${textSafety.reason ?? "prohibited claim"} ('${textSafety.matchedPhrase ?? ""}')`,
    };
  }


  if (!product) {
    return {
      ...claim,
      verdict: "contradicted",
      critical: true,
      weight: 2.0,
      evidenceValue: null,
      reason: `Product with ID '${claim.productId}' does not exist in the candidate catalogue.`,
    };
  }

  if (product.status !== "active") {
    return {
      ...claim,
      verdict: "contradicted",
      critical: true,
      weight: 2.0,
      evidenceValue: product.status,
      reason: `Product '${product.name}' is '${product.status}'. Only active products can be recommended.`,
    };
  }


  if (claim.type === "subjective_opinion") {
    return {
      ...claim,
      verdict: "supported",
      critical: false,
      weight: 0.0,
      evidenceValue: null,
      reason: "Subjective opinion without prohibited claims (not counted as factual evidence)",
    };
  }


  if (claim.type === "visual_fact") {
    return evaluateVisualFactClaim(claim, product);
  }


  if (claim.type === "constraint_match") {
    return evaluateConstraintMatchClaim(claim, product, constraints);
  }


  return evaluateCatalogueFactClaim(claim, product);
}

function evaluateVisualFactClaim(claim: RecommendationClaim, product: Product): EvaluatedClaim {
  const isCritical = claim.critical || isCriticalField(claim.field);
  const visual = product.approvedVisualAttributes;

  if (!visual || !visual.ownerReviewed) {
    return {
      ...claim,
      verdict: "unsupported",
      critical: isCritical,
      weight: isCritical ? 2.0 : 1.0,
      evidenceValue: null,
      reason: "Visual attributes have not been reviewed and approved by the store owner.",
    };
  }

  const claimValNorm = normalizeString(claim.value);


  if (claim.field === "primaryColor") {
    const matches =
      normalizeString(visual.primaryColor) === claimValNorm ||
      visual.secondaryColors.map(normalizeString).includes(claimValNorm);
    return {
      ...claim,
      verdict: matches ? "supported" : "contradicted",
      critical: isCritical,
      weight: 1.0,
      evidenceValue: visual.primaryColor,
      reason: matches
        ? "Visual primary color matches approved visual attributes."
        : `Claimed visual color '${String(claim.value)}' contradicts approved color '${visual.primaryColor}'.`,
    };
  }

  if (claim.field === "ankleProfile") {
    const matches = normalizeString(visual.ankleProfile) === claimValNorm;
    return {
      ...claim,
      verdict: matches ? "supported" : "contradicted",
      critical: isCritical,
      weight: 1.0,
      evidenceValue: visual.ankleProfile,
      reason: matches
        ? "Visual ankle profile matches approved visual attributes."
        : `Claimed ankle profile '${String(claim.value)}' contradicts approved profile '${visual.ankleProfile}'.`,
    };
  }

  if (claim.field === "closureType") {
    const matches = normalizeString(visual.closureType) === claimValNorm;
    return {
      ...claim,
      verdict: matches ? "supported" : "contradicted",
      critical: isCritical,
      weight: 1.0,
      evidenceValue: visual.closureType,
      reason: matches
        ? "Visual closure matches approved visual attributes."
        : `Claimed closure '${String(claim.value)}' contradicts approved closure '${visual.closureType}'.`,
    };
  }


  const matchedInTags = visual.styleTags.map(normalizeString).includes(claimValNorm);
  const matchedInMaterials = visual.apparentMaterials.map(normalizeString).includes(claimValNorm);
  const matchedSilhouette = normalizeString(visual.silhouette) === claimValNorm;

  if (matchedInTags || matchedInMaterials || matchedSilhouette) {
    return {
      ...claim,
      verdict: "supported",
      critical: false,
      weight: 1.0,
      evidenceValue: visual,
      reason: "Visual claim matches approved visual analysis tags/attributes.",
    };
  }

  return {
    ...claim,
    verdict: "unsupported",
    critical: isCritical,
    weight: isCritical ? 2.0 : 1.0,
    evidenceValue: visual,
    reason: `Claimed visual property '${String(claim.value)}' is not verified in approved visual attributes.`,
  };
}

function evaluateConstraintMatchClaim(
  claim: RecommendationClaim,
  product: Product,
  constraints?: CustomerConstraints
): EvaluatedClaim {
  const isCritical = claim.critical || isCriticalField(claim.field);


  if (!constraints) {
    return {
      ...claim,
      verdict: "supported",
      critical: isCritical,
      weight: 1.0,
      evidenceValue: null,
      reason: "Constraint match asserted with no customer constraint conflicts.",
    };
  }


  if (constraints.budgetMax !== null) {
    if (claim.field === "priceAmount" || normalizeString(claim.text).includes("budget")) {
      if (product.priceAmount > constraints.budgetMax) {
        return {
          ...claim,
          verdict: "contradicted",
          critical: true,
          weight: 2.0,
          evidenceValue: product.priceAmount,
          reason: `Product price ($${product.priceAmount}) exceeds customer budget max ($${constraints.budgetMax}).`,
        };
      }
    }
  }


  if (constraints.sizes.length > 0) {
    if (claim.field === "availableSizes" || normalizeString(claim.text).includes("size")) {
      const hasAny = constraints.sizes.some((s) => product.availableSizes.includes(s));
      if (!hasAny) {
        return {
          ...claim,
          verdict: "contradicted",
          critical: true,
          weight: 2.0,
          evidenceValue: product.availableSizes,
          reason: `None of requested sizes (${constraints.sizes.join(", ")}) are available in catalogue.`,
        };
      }
    }
  }


  if (constraints.useGroups.length > 0) {
    if (claim.field === "useGroup" || normalizeString(claim.text).includes("running") || normalizeString(claim.text).includes("walk")) {
      if (!constraints.useGroups.includes(product.useGroup)) {
        return {
          ...claim,
          verdict: "contradicted",
          critical: true,
          weight: 2.0,
          evidenceValue: product.useGroup,
          reason: `Product useGroup '${product.useGroup}' does not match requested groups (${constraints.useGroups.join(", ")}).`,
        };
      }
    }
  }

  return {
    ...claim,
    verdict: "supported",
    critical: isCritical,
    weight: 1.0,
    evidenceValue: null,
    reason: "Constraint match verified against catalogue and customer requirements.",
  };
}

function evaluateCatalogueFactClaim(claim: RecommendationClaim, product: Product): EvaluatedClaim {
  const field = claim.field;
  const isCritical = claim.critical || isCriticalField(field);

  if (!field) {
    return {
      ...claim,
      verdict: "unsupported",
      critical: isCritical,
      weight: isCritical ? 2.0 : 1.0,
      evidenceValue: null,
      reason: claim.text || "Catalogue fact claim is missing a specific evidence field.",
    };
  }

  switch (field) {
    case "priceAmount": {
      if (typeof claim.value !== "number" || !Number.isFinite(claim.value) || claim.value <= 0) {
        return {
          ...claim,
          verdict: "unsupported",
          critical: true,
          weight: 2.0,
          evidenceValue: product.priceAmount,
          reason: `Claim value for 'priceAmount' must be a finite positive number, received '${String(claim.value)}'`,
        };
      }
      const matches = Math.abs(claim.value - product.priceAmount) < 0.01;
      return {
        ...claim,
        verdict: matches ? "supported" : "contradicted",
        critical: true,
        weight: 2.0,
        evidenceValue: product.priceAmount,
        reason: matches
          ? `Price matches catalogue ($${product.priceAmount}).`
          : `Claimed price ($${claim.value}) contradicts catalogue price ($${product.priceAmount}).`,
      };
    }

    case "currency": {
      if (typeof claim.value !== "string" || claim.value.trim().length === 0) {
        return {
          ...claim,
          verdict: "unsupported",
          critical: true,
          weight: 1.0,
          evidenceValue: product.currency,
          reason: `Claim value for 'currency' must be a valid string, received '${String(claim.value)}'`,
        };
      }
      const matches = claim.value.trim().toUpperCase() === product.currency;
      return {
        ...claim,
        verdict: matches ? "supported" : "contradicted",
        critical: true,
        weight: 1.0,
        evidenceValue: product.currency,
        reason: matches
          ? "Currency matches 'USD'."
          : `Claimed currency '${claim.value}' contradicts '${product.currency}'.`,
      };
    }

    case "name": {
      if (typeof claim.value !== "string" || claim.value.trim().length === 0) {
        return {
          ...claim,
          verdict: "unsupported",
          critical: true,
          weight: 2.0,
          evidenceValue: product.name,
          reason: `Claim value for 'name' must be a valid string, received '${String(claim.value)}'`,
        };
      }
      const matches = normalizeString(claim.value) === normalizeString(product.name);
      return {
        ...claim,
        verdict: matches ? "supported" : "contradicted",
        critical: true,
        weight: 2.0,
        evidenceValue: product.name,
        reason: matches
          ? "Product name matches catalogue."
          : `Claimed name '${claim.value}' contradicts catalogue name '${product.name}'.`,
      };
    }

    case "useGroup": {
      if (typeof claim.value !== "string" || !isAllowedEnumValue(claim.value, useGroups)) {
        return {
          ...claim,
          verdict: "unsupported",
          critical: true,
          weight: 2.0,
          evidenceValue: product.useGroup,
          reason: `Claim value for 'useGroup' must be one of: ${useGroups.join(", ")}. Received '${String(claim.value)}'`,
        };
      }
      const matches = normalizeString(claim.value) === normalizeString(product.useGroup);
      return {
        ...claim,
        verdict: matches ? "supported" : "contradicted",
        critical: true,
        weight: 2.0,
        evidenceValue: product.useGroup,
        reason: matches
          ? `Use group matches '${product.useGroup}'.`
          : `Claimed use group '${claim.value}' contradicts '${product.useGroup}'.`,
      };
    }

    case "availableSizes": {
      const isPositiveFiniteNumber = (val: unknown): val is number =>
        typeof val === "number" && Number.isFinite(val) && val > 0;

      if (isPositiveFiniteNumber(claim.value)) {
        const matches = product.availableSizes.includes(claim.value);
        return {
          ...claim,
          verdict: matches ? "supported" : "contradicted",
          critical: true,
          weight: 2.0,
          evidenceValue: product.availableSizes,
          reason: matches
            ? `Size ${claim.value} is available.`
            : `Size ${claim.value} is NOT available in catalogue sizes (${product.availableSizes.join(", ")}).`,
        };
      }
      if (Array.isArray(claim.value) && claim.value.length > 0 && claim.value.every(isPositiveFiniteNumber)) {
        const allMatch = claim.value.every(
          (s) => product.availableSizes.includes(s)
        );
        return {
          ...claim,
          verdict: allMatch ? "supported" : "contradicted",
          critical: true,
          weight: 2.0,
          evidenceValue: product.availableSizes,
          reason: allMatch
            ? "All claimed sizes are available."
            : `Some claimed sizes are not available in (${product.availableSizes.join(", ")}).`,
        };
      }
      return {
        ...claim,
        verdict: "unsupported",
        critical: true,
        weight: 2.0,
        evidenceValue: product.availableSizes,
        reason: "Available size claim must be a finite positive number or an array of finite positive numbers.",
      };
    }

    case "stockStatus": {
      if (typeof claim.value !== "string" || !isAllowedEnumValue(claim.value, stockStatuses)) {
        return {
          ...claim,
          verdict: "unsupported",
          critical: true,
          weight: 2.0,
          evidenceValue: product.stockStatus,
          reason: `Claim value for 'stockStatus' must be one of: ${stockStatuses.join(", ")}. Received '${String(claim.value)}'`,
        };
      }
      const matches = normalizeString(claim.value) === normalizeString(product.stockStatus);
      return {
        ...claim,
        verdict: matches ? "supported" : "contradicted",
        critical: true,
        weight: 2.0,
        evidenceValue: product.stockStatus,
        reason: matches
          ? `Stock status matches '${product.stockStatus}'.`
          : `Claimed stock status '${claim.value}' contradicts '${product.stockStatus}'.`,
      };
    }

    case "genderFit": {
      if (typeof claim.value !== "string" || !isAllowedEnumValue(claim.value, genderFits)) {
        return {
          ...claim,
          verdict: "unsupported",
          critical: true,
          weight: 1.5,
          evidenceValue: product.genderFit,
          reason: `Claim value for 'genderFit' must be one of: ${genderFits.join(", ")}. Received '${String(claim.value)}'`,
        };
      }
      const claimedFit = normalizeString(claim.value);
      const prodFit = normalizeString(product.genderFit);
      const matches = claimedFit === prodFit || prodFit === "unisex";
      return {
        ...claim,
        verdict: matches ? "supported" : "contradicted",
        critical: true,
        weight: 1.5,
        evidenceValue: product.genderFit,
        reason: matches
          ? `Gender fit matches '${product.genderFit}'.`
          : `Claimed fit '${claim.value}' contradicts '${product.genderFit}'.`,
      };
    }

    case "breathable": {
      if (product.breathable === null) {
        return {
          ...claim,
          verdict: "unsupported",
          critical: isCritical,
          weight: 1.0,
          evidenceValue: null,
          reason: "Breathability is not recorded for this product.",
        };
      }
      if (typeof claim.value !== "boolean") {
        return {
          ...claim,
          verdict: "unsupported",
          critical: isCritical,
          weight: 1.0,
          evidenceValue: product.breathable,
          reason: `Claim value for 'breathable' must be a strict boolean, received '${String(claim.value)}'.`,
        };
      }
      const matches = claim.value === product.breathable;
      return {
        ...claim,
        verdict: matches ? "supported" : "contradicted",
        critical: isCritical,
        weight: 1.0,
        evidenceValue: product.breathable,
        reason: matches
          ? `Breathable value matches (${product.breathable}).`
          : `Claimed breathable (${claim.value}) contradicts catalogue (${product.breathable}).`,
      };
    }

    case "waterResistant": {
      if (product.waterResistant === null) {
        return {
          ...claim,
          verdict: "unsupported",
          critical: isCritical,
          weight: 1.5,
          evidenceValue: null,
          reason: "Water resistance is not recorded for this product.",
        };
      }
      if (typeof claim.value !== "boolean") {
        return {
          ...claim,
          verdict: "unsupported",
          critical: true,
          weight: 1.5,
          evidenceValue: product.waterResistant,
          reason: `Claim value for 'waterResistant' must be a strict boolean, received '${String(claim.value)}'.`,
        };
      }
      const matches = claim.value === product.waterResistant;
      return {
        ...claim,
        verdict: matches ? "supported" : "contradicted",
        critical: true,
        weight: 1.5,
        evidenceValue: product.waterResistant,
        reason: matches
          ? `Water resistance matches (${product.waterResistant}).`
          : `Claimed water resistance (${claim.value}) contradicts catalogue (${product.waterResistant}).`,
      };
    }

    case "weightGrams": {
      if (product.weightGrams === null) {
        return {
          ...claim,
          verdict: "unsupported",
          critical: isCritical,
          weight: 1.0,
          evidenceValue: null,
          reason: "Product weight is unknown in catalogue specifications.",
        };
      }
      if (typeof claim.value !== "number" || !Number.isFinite(claim.value) || claim.value <= 0) {
        return {
          ...claim,
          verdict: "unsupported",
          critical: isCritical,
          weight: 1.0,
          evidenceValue: product.weightGrams,
          reason: `Claim value for 'weightGrams' must be a finite positive number, received '${String(claim.value)}'.`,
        };
      }
      const matches = Math.abs(claim.value - product.weightGrams) <= 10;
      return {
        ...claim,
        verdict: matches ? "supported" : "contradicted",
        critical: isCritical,
        weight: 1.0,
        evidenceValue: product.weightGrams,
        reason: matches
          ? `Weight matches catalogue (~${product.weightGrams}g).`
          : `Claimed weight (${claim.value}g) contradicts catalogue (${product.weightGrams}g).`,
      };
    }

    case "cushioningLevel":
    case "supportLevel":
    case "flexibilityLevel":
    case "gripLevel": {
      const prodLevel = product[field];
      if (prodLevel === "unknown") {
        return {
          ...claim,
          verdict: "unsupported",
          critical: isCritical,
          weight: 1.0,
          evidenceValue: "unknown",
          reason: `${field} is marked as unknown in catalogue.`,
        };
      }
      if (typeof claim.value !== "string" || !isAllowedEnumValue(claim.value, attributeLevels)) {
        return {
          ...claim,
          verdict: "unsupported",
          critical: isCritical,
          weight: 1.0,
          evidenceValue: prodLevel,
          reason: `Claim value for '${field}' must be one of: ${attributeLevels.join(", ")}. Received '${String(claim.value)}'.`,
        };
      }
      const matches = normalizeString(claim.value) === normalizeString(prodLevel);
      return {
        ...claim,
        verdict: matches ? "supported" : "contradicted",
        critical: isCritical,
        weight: 1.0,
        evidenceValue: prodLevel,
        reason: matches
          ? `${field} matches '${prodLevel}'.`
          : `Claimed ${field} '${claim.value}' contradicts '${prodLevel}'.`,
      };
    }

    case "primaryColor":
    case "upperMaterial":
    case "outsoleMaterial":
    case "closureType": {
      const prodVal = product[field];
      if (typeof claim.value !== "string") {
        return {
          ...claim,
          verdict: "unsupported",
          critical: isCritical,
          weight: 1.0,
          evidenceValue: prodVal,
          reason: `Claim value for '${field}' must be a string, received '${String(claim.value)}'.`,
        };
      }
      const matches = normalizeString(claim.value) === normalizeString(prodVal);
      return {
        ...claim,
        verdict: matches ? "supported" : "contradicted",
        critical: isCritical,
        weight: 1.0,
        evidenceValue: prodVal,
        reason: matches
          ? `${field} matches '${prodVal}'.`
          : `Claimed ${field} '${claim.value}' contradicts catalogue '${prodVal}'.`,
      };
    }

    case "bestFor":
    case "notRecommendedFor": {
      const productValues = product[field];
      const claimedValues = Array.isArray(claim.value) ? claim.value : [claim.value];
      const validValues = claimedValues.every(
        (value): value is string => typeof value === "string" && value.trim().length > 0,
      );
      const matches = validValues && claimedValues.every((value) =>
        productValues.some((productValue) => normalizeString(productValue) === normalizeString(value)),
      );
      return {
        ...claim,
        verdict: matches ? "supported" : "contradicted",
        critical: isCritical,
        weight: 1.0,
        evidenceValue: productValues,
        reason: matches
          ? `${field} matches the catalogue.`
          : `Claimed ${field} values do not match the catalogue.`,
      };
    }

    case "ankleProfile": {
      const prodVal = product.ankleProfile;
      if (typeof claim.value !== "string" || !isAllowedEnumValue(claim.value, ankleProfiles)) {
        return {
          ...claim,
          verdict: "unsupported",
          critical: isCritical,
          weight: 1.0,
          evidenceValue: prodVal,
          reason: `Claim value for 'ankleProfile' must be one of: ${ankleProfiles.join(", ")}. Received '${String(claim.value)}'.`,
        };
      }
      const matches = normalizeString(claim.value) === normalizeString(prodVal);
      return {
        ...claim,
        verdict: matches ? "supported" : "contradicted",
        critical: isCritical,
        weight: 1.0,
        evidenceValue: prodVal,
        reason: matches
          ? `ankleProfile matches '${prodVal}'.`
          : `Claimed ankleProfile '${claim.value}' contradicts catalogue '${prodVal}'.`,
      };
    }

    case "approvedVisualAttributes": {
      return evaluateVisualFactClaim(claim, product);
    }

    default: {
      return {
        ...claim,
        verdict: "unsupported",
        critical: isCritical,
        weight: isCritical ? 2.0 : 1.0,
        evidenceValue: null,
        reason: `Unsupported evidence field: '${String(field)}'`,
      };
    }
  }
}
