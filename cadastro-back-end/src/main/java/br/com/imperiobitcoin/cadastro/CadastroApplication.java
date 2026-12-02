package br.com.imperiobitcoin.cadastro;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@SpringBootApplication
public class CadastroApplication {
    public static void main(String[] args) {
        if (java.util.Arrays.asList(args).contains("--provision-founder")) {
            var app = new SpringApplication(CadastroApplication.class);
            app.setWebApplicationType(org.springframework.boot.WebApplicationType.NONE);
            try (var context = app.run(args)) {
                context.getBean(FounderProvisioning.class).interactive();
            }
            return;
        }
        SpringApplication.run(CadastroApplication.class, args);
    }
}

@RestController
class HealthController {
    @GetMapping("/health")
    Map<String, String> health() {
        return Map.of("service", "cadastro", "status", "UP");
    }
}
