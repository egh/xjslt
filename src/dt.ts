/*
 * Copyright (C) 2021-2026 Erik Hetzner
 *
 * This file is part of XJSLT.
 *
 * XJSLT is free software: you can redistribute it and/or modify it
 * under the terms of the GNU Lesser General Public License as
 * published by the Free Software Foundation, either version 3 of the
 * License, or (at your option) any later version.
 *
 * XJSLT is distributed in the hope that it will be useful, but
 * WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the GNU
 * Lesser General Public License for more details.
 *
 * You should have received a copy of the GNU Lesser General Public
 * License along with XJSLT. If not, see
 * <https://www.gnu.org/licenses/>.
1 */

import { Feature, Rule, RuleTreeNode } from "./definitions";

export function buildRuleTree<T, U>(
  rules: Rule<T, U>[],
): RuleTreeNode<T, U> | undefined {
  if (rules.length === 0) {
    return undefined;
  }

  /* gather all the features for the rules we have */
  const allFeatures = new Set<Feature<T, unknown>>();
  for (const rule of rules) {
    for (const feature of rule.features) {
      allFeatures.add(feature);
    }
  }

  /* Special case when all of our rules are completely matched. */
  if (allFeatures.size === 0) {
    return { results: rules.map((rule) => rule.result) };
  }

  /* TODO: Get a better feature to pivot on at the start */
  const feature = Array.from(allFeatures)[0];

  const matchingRules: Rule<T, U>[] = [];
  const nonMatchingRules: Rule<T, U>[] = [];
  const irrelevantRules: Rule<T, U>[] = [];
  const fullyMatchedRules: Rule<T, U>[] = [];

  for (const rule of rules) {
    if (rule.features.length === 0) {
      /* This rule has been "fully matched" and should be added to the results. */
      fullyMatchedRules.push(rule);
    } else if (rule.features.some((f) => f.equals(feature))) {
      matchingRules.push(rule);
    } else if (rule.features.some((f) => f.matchesSameType(feature))) {
      nonMatchingRules.push(rule);
    } else {
      irrelevantRules.push(rule);
    }
  }

  /* The set of matching rules minus the feature that just matched */
  const matchingRulesWithoutThisFeature = matchingRules.map((rule) => {
    return {
      ...rule,
      features: rule.features.filter((f) => !f.equals(feature)),
    };
  });

  return {
    feature: feature,
    matched: buildRuleTree(
      irrelevantRules.concat(matchingRulesWithoutThisFeature),
    ),
    notMatched: buildRuleTree(nonMatchingRules.concat(irrelevantRules)),
    results: fullyMatchedRules.map((rule) => rule.result),
  };
}

export function findMatchingRules<T, U>(
  tree: RuleTreeNode<T, U>,
  thing_to_match: T,
): U[] {
  const results: U[] = [];
  const stack: (RuleTreeNode<T, U> | null)[] = [tree];

  while (stack.length > 0) {
    const node = stack.pop();
    if (!node) continue;

    results.push(...node.results);

    if (node.feature) {
      if (node.feature.matches(thing_to_match)) {
        stack.push(node.matched);
      } else if (node.notMatched) {
        stack.push(node.notMatched);
      }        
    }
  }

  return results;
}
