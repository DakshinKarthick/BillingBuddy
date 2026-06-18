package com.dakshin.billingbuddy.controller;

import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class login {
    @RequestMapping("/")
    public String get_user_details() {
        return "hello how are you";
    }
}
