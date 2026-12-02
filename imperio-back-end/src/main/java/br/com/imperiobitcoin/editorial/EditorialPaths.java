package br.com.imperiobitcoin.editorial;

import java.net.URI;
import java.nio.file.Path;

final class EditorialPaths {
    private EditorialPaths() {}

    static Path resolve(String value) {
        Path path = value.startsWith("file:") ? Path.of(URI.create(value)) : Path.of(value);
        return path.toAbsolutePath().normalize();
    }
}
