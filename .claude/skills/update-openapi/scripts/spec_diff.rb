#!/usr/bin/env ruby
# Structural diff of two OpenAPI YAML files: added, removed and changed
# operations and schemas (line diffs are mostly reordering, so ignore those).
# Usage: ruby --disable-gems spec_diff.rb <old.yaml> <new.yaml>
require "yaml"

old = YAML.load_file(ARGV[0]); new = YAML.load_file(ARGV[1])
norm = ->(x) { x.is_a?(Hash) ? x.sort.map { |k, v| [k, norm[v]] } : x.is_a?(Array) ? x.map { |e| norm[e] } : x }
ops = ->(d) { h = {}; (d["paths"] || {}).each { |p, ms| ms.each { |m, v| h[[p, m]] = v if v.is_a?(Hash) } }; h }
o, n = ops[old], ops[new]
label = ->(h, k) { "#{h[k]["operationId"]}  #{k[1].upcase} #{k[0]}" }

section = ->(title, items) { puts "#{title} (#{items.size}):"; items.each { |i| puts "  #{i}" }; puts "  none" if items.empty? }
section["Added operations", (n.keys - o.keys).sort.map { |k| label[n, k] }]
section["Removed operations", (o.keys - n.keys).sort.map { |k| label[o, k] }]
section["Changed operations", (n.keys & o.keys).sort.select { |k| norm[n[k]] != norm[o[k]] }.map { |k| label[n, k] }]

os = old.dig("components", "schemas") || {}; ns = new.dig("components", "schemas") || {}
section["Added schemas", (ns.keys - os.keys).sort]
section["Removed schemas", (os.keys - ns.keys).sort]
changed = (ns.keys & os.keys).sort.select { |k| norm[ns[k]] != norm[os[k]] }
puts "Changed schemas (#{changed.size}):"
puts "  none" if changed.empty?
changed.each do |k|
  a = (ns[k]["properties"] || {}); b = (os[k]["properties"] || {})
  puts "  #{k}"
  puts "    + properties: #{(a.keys - b.keys).join(", ")}" unless (a.keys - b.keys).empty?
  puts "    - properties: #{(b.keys - a.keys).join(", ")}" unless (b.keys - a.keys).empty?
  (a.keys & b.keys).each { |p| puts "    ~ #{p}: #{b[p].inspect} -> #{a[p].inspect}" if norm[a[p]] != norm[b[p]] }
  ro = os[k]["required"] || []; rn = ns[k]["required"] || []
  puts "    + required: #{(rn - ro).join(", ")}" unless (rn - ro).empty?
  puts "    - required: #{(ro - rn).join(", ")}" unless (ro - rn).empty?
  puts "    ~ enum: #{os[k]["enum"].inspect} -> #{ns[k]["enum"].inspect}" if os[k]["enum"] != ns[k]["enum"]
end
