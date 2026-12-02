package com.dakshin.billingbuddy.security;

import com.dakshin.billingbuddy.service.CustomUserDetailsService;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.lang.NonNull;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

@Component
public class JwtAuthFilter extends OncePerRequestFilter {

    // JwtUtil verifies the token; the user service supplies current account details and authorities.
    private final JwtUtil jwtUtil;
    private final CustomUserDetailsService userDetailsService;

    public JwtAuthFilter(JwtUtil jwtUtil, CustomUserDetailsService userDetailsService) {
        this.jwtUtil = jwtUtil;
        this.userDetailsService = userDetailsService;
    }

    @Override
    protected void doFilterInternal(
            @NonNull HttpServletRequest request,
            @NonNull HttpServletResponse response,
            @NonNull FilterChain filterChain
    ) throws ServletException, IOException {

        // Authenticated API requests use: Authorization: Bearer <token>
        String header = request.getHeader("Authorization");

        if (header == null || !header.startsWith("Bearer ")) {
            // Leave the request unauthenticated. Spring Security will still allow public endpoints.
            filterChain.doFilter(request, response);
            return;
        }

        // "Bearer " is seven characters; everything after it is the compact JWT.
        String token = header.substring(7);

        // Do not replace authentication if an earlier filter has already established it.
        if (jwtUtil.isValid(token) && SecurityContextHolder.getContext().getAuthentication() == null) {
            String username = jwtUtil.extractUsername(token);

            // Reload the user so authorization uses the current database role and account state.
            UserDetails userDetails = userDetailsService.loadUserByUsername(username);

            // The JWT has already proved identity, so no password credentials are needed here.
            UsernamePasswordAuthenticationToken authToken =
                    new UsernamePasswordAuthenticationToken(userDetails, null, userDetails.getAuthorities());

            // Attach request information such as the remote address to the authentication object.
            authToken.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));

            // Make the authenticated user available to the remaining Spring Security chain.
            SecurityContextHolder.getContext().setAuthentication(authToken);
        }

        // Continue toward authorization checks and, when allowed, the requested controller.
        filterChain.doFilter(request, response);
    }
}
