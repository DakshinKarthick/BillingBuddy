package com.dakshin.billingbuddy.controller;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.RequestMapping;

/**
 * Catches all non-API routes and forwards them to the React frontend's index.html.
 * This allows React Router to handle client-side navigation correctly when the
 * frontend is served directly from the Spring Boot JAR.
 *
 * Only activated when the React static files are bundled inside the JAR
 * (i.e., when building with the web-jar profile for the Windows 7 server PC).
 */
@Controller
public class FrontendController {

    /**
     * Forward all routes that are NOT under /api to index.html so that
     * React Router can handle them on the client side.
     */
    @RequestMapping(value = {
            "/",
            "/login",
            "/dashboard",
            "/billing",
            "/products",
            "/customers",
            "/invoices",
            "/reports",
            "/settings",
            "/users"
    })
    public String forwardToFrontend() {
        return "forward:/index.html";
    }
}
