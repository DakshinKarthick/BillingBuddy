package com.dakshin.billingbuddy.service;

import com.dakshin.billingbuddy.entities.Product;
import com.dakshin.billingbuddy.entities.StoreSettings;
import com.dakshin.billingbuddy.exception.BadRequestException;
import com.dakshin.billingbuddy.repository.ProductRepo;
import com.dakshin.billingbuddy.repository.StoreSettingsRepo;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * Pushes the BillingBuddy product master out to the public StockViewer storefront
 * (a Supabase {@code products} table the web app reads). Billing stays the single
 * source of truth; the web is a read-only mirror, refreshed on demand when an ADMIN
 * clicks "Publish to Web" (Option C).
 *
 * <p>Column mapping (BillingBuddy -&gt; Supabase):
 * <pre>
 *   skuCode (numeric) -&gt; product_code   (upsert key / bigint PK)
 *   name              -&gt; product_name
 *   localName         -&gt; tamil_name
 *   mrp               -&gt; mrp
 *   sellingRate       -&gt; selling_price
 *   currentStock      -&gt; stock
 * </pre>
 *
 * <p>Products with {@code isActive == false} are removed from the web instead of
 * upserted. Products whose SKU isn't a plain integer are skipped (the web table
 * keys on a bigint) and reported back so they can be fixed.
 *
 * <p>We talk to Supabase's PostgREST API with the project's <b>secret</b>
 * (service_role) key, which bypasses row-level security — so no write policies are
 * needed and the key must never reach the browser. JSON (de)serialization is left to
 * the runtime message converters: we hand {@link RestClient} plain {@code Map}/{@code List}
 * values and never import Jackson directly (it isn't on the compile classpath here).
 */
@Service
public class CatalogPublishService {

    /** PostgREST handles large bodies fine; batching just keeps requests modest. */
    private static final int UPSERT_BATCH = 500;
    private static final int DELETE_BATCH = 200;

    private final ProductRepo productRepo;
    private final StoreSettingsRepo settingsRepo;
    private final String defaultUrl;
    private final String defaultKey;
    private final String table;

    public CatalogPublishService(
            ProductRepo productRepo,
            StoreSettingsRepo settingsRepo,
            @Value("${supabase.url:}") String supabaseUrl,
            @Value("${supabase.service-key:}") String serviceKey,
            @Value("${supabase.products-table:products}") String table) {
        this.productRepo = productRepo;
        this.settingsRepo = settingsRepo;
        this.defaultUrl = supabaseUrl;
        this.defaultKey = serviceKey;
        this.table = table;
    }

    public PublishResult publish() {
        // Prefer values saved in Settings (DB); fall back to application.properties / env.
        StoreSettings settings = settingsRepo.findById(1L).orElse(null);
        String supabaseUrl = (settings != null && !isBlank(settings.getSupabaseUrl()))
                ? settings.getSupabaseUrl() : defaultUrl;
        String serviceKey = (settings != null && !isBlank(settings.getSupabaseServiceKey()))
                ? settings.getSupabaseServiceKey() : defaultKey;
        if (isBlank(supabaseUrl) || isBlank(serviceKey)) {
            throw new BadRequestException(
                    "Supabase isn't configured. Enter the Supabase URL and secret (service_role) key "
                            + "in Settings → Web Publishing, then publish again.");
        }

        List<Map<String, Object>> rows = new ArrayList<>();
        List<Long> inactiveCodes = new ArrayList<>();
        int skipped = 0;

        for (Product p : productRepo.findAll()) {
            Long code = numericSku(p.getSkuCode());
            if (Boolean.FALSE.equals(p.getIsActive())) {
                // Explicitly discontinued -> take it off the web catalog.
                if (code != null) inactiveCodes.add(code);
                continue;
            }
            if (code == null) {
                // The web product_code is a bigint; a non-numeric SKU can't be mapped to it.
                skipped++;
                continue;
            }
            rows.add(toWebRow(code, p));
        }

        RestClient client = RestClient.builder()
                .baseUrl(supabaseUrl)
                .defaultHeader("apikey", serviceKey)
                .defaultHeader("Authorization", "Bearer " + serviceKey)
                .build();

        for (List<Map<String, Object>> batch : chunk(rows, UPSERT_BATCH)) {
            upsert(client, batch);
        }
        for (List<Long> batch : chunk(inactiveCodes, DELETE_BATCH)) {
            deleteByCodes(client, batch);
        }

        return new PublishResult(rows.size(), inactiveCodes.size(), skipped);
    }

    private Map<String, Object> toWebRow(Long code, Product p) {
        Map<String, Object> row = new LinkedHashMap<>();
        row.put("product_code", code);
        row.put("product_name", p.getName());
        row.put("tamil_name", p.getLocalName());
        row.put("mrp", p.getMrp() != null ? p.getMrp() : BigDecimal.ZERO);
        row.put("selling_price", p.getSellingRate() != null ? p.getSellingRate() : BigDecimal.ZERO);
        row.put("stock", p.getCurrentStock() != null ? p.getCurrentStock() : 0);
        return row;
    }

    /** Upsert a batch keyed on product_code (insert new rows, update existing ones). */
    private void upsert(RestClient client, List<Map<String, Object>> batch) {
        if (batch.isEmpty()) return;
        try {
            client.post()
                    .uri(uri -> uri.path("/rest/v1/" + table)
                            .queryParam("on_conflict", "product_code")
                            .build())
                    .contentType(MediaType.APPLICATION_JSON)
                    .header("Prefer", "resolution=merge-duplicates,return=minimal")
                    .body(batch)
                    .retrieve()
                    .toBodilessEntity();
        } catch (RestClientResponseException ex) {
            throw new BadRequestException("Supabase upsert failed ("
                    + ex.getStatusCode().value() + "): " + ex.getResponseBodyAsString());
        }
    }

    private void deleteByCodes(RestClient client, List<Long> codes) {
        if (codes.isEmpty()) return;
        String inList = "in.(" + codes.stream().map(String::valueOf).collect(Collectors.joining(",")) + ")";
        try {
            client.method(HttpMethod.DELETE)
                    .uri(uri -> uri.path("/rest/v1/" + table)
                            .queryParam("product_code", inList)
                            .build())
                    .retrieve()
                    .toBodilessEntity();
        } catch (RestClientResponseException ex) {
            throw new BadRequestException("Supabase delete failed ("
                    + ex.getStatusCode().value() + "): " + ex.getResponseBodyAsString());
        }
    }

    private static Long numericSku(String sku) {
        if (sku == null) return null;
        // SKUs look like "PRD-01001" — pull out the digits so they map to the web bigint
        // product_code (1001). A plain Long.parseLong would skip every PRD-... product.
        String digits = sku.replaceAll("[^0-9]", "");
        if (digits.isEmpty()) return null;
        try {
            return Long.parseLong(digits);
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private static boolean isBlank(String s) {
        return s == null || s.isBlank();
    }

    private static <T> List<List<T>> chunk(List<T> list, int size) {
        List<List<T>> chunks = new ArrayList<>();
        for (int i = 0; i < list.size(); i += size) {
            chunks.add(list.subList(i, Math.min(i + size, list.size())));
        }
        return chunks;
    }

    /** Summary returned to the UI: how many rows were pushed, removed, and skipped. */
    public record PublishResult(int published, int removed, int skipped) {}
}
