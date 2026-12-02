package com.dakshin.billingbuddy.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.SecretKey;
import java.util.Date;

@Component
public class JwtUtil {

    // The same HMAC key is used to sign new tokens and verify incoming tokens.
    private final SecretKey key;
    // Token lifetime from application.properties, expressed in milliseconds.
    private final long expirationMs;

    public JwtUtil(
            @Value("${jwt.secret}") String secret,
            @Value("${jwt.expiration-ms}") long expirationMs
    ) {
        // Convert the configured secret into a key that JJWT can use for HMAC signing.
        this.key = Keys.hmacShaKeyFor(secret.getBytes());
        this.expirationMs = expirationMs;
    }

    public String generateToken(String username, String role) {
        // JWT date claims use absolute points in time. JJWT accepts them as Date values.
        Date now = new Date();
        Date expiry = new Date(now.getTime() + expirationMs);

        return Jwts.builder()
                // Standard claims: sub identifies the user, iat records creation, and exp limits validity.
                .subject(username)
                // Application-specific claim included in the token payload.
                .claim("role", role)
                .issuedAt(now)
                .expiration(expiry)
                // Signing makes any later change to the header or payload detectable.
                .signWith(key)
                .compact();
    }

    public Claims parseClaims(String token) {
        return Jwts.parser()
                // Parsing succeeds only when the token has a valid signature and valid time claims.
                .verifyWith(key)
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }

    public String extractUsername(String token) {
        // The username was stored in the standard subject (sub) claim.
        return parseClaims(token).getSubject();
    }

    public boolean isValid(String token) {
        try {
            // Verification happens while parsing; no claim needs to be read here.
            parseClaims(token);
            return true;
        } catch (Exception e) {
            // Expired, malformed, or incorrectly signed tokens all fail validation.
            return false;
        }
    }
}
