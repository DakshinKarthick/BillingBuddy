package com.dakshin.billingbuddy.controller;

import com.dakshin.billingbuddy.service.CatalogPublishService;
import com.dakshin.billingbuddy.service.CatalogPublishService.PublishResult;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Publishes the product master to the public StockViewer web catalog.
 * ADMIN-only — enforced in {@code SecurityConfig} for {@code /api/v1/catalog/**}.
 */
@RestController
@RequestMapping("/api/v1/catalog")
public class CatalogController {

    private final CatalogPublishService catalogPublishService;

    public CatalogController(CatalogPublishService catalogPublishService) {
        this.catalogPublishService = catalogPublishService;
    }

    @PostMapping("/publish")
    public PublishResult publish() {
        return catalogPublishService.publish();
    }
}
