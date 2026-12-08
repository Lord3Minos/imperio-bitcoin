package br.com.imperiobitcoin.editorial;

import org.springframework.http.HttpStatus;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import javax.imageio.ImageIO;
import javax.imageio.stream.MemoryCacheImageInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.Locale;

final class EditorialImages {
    private EditorialImages() {}

    static Image read(MultipartFile file, int maxSide, boolean asPng) {
        if (file.isEmpty() || file.getSize() > 2 * 1024 * 1024) throw invalidImage(maxSide);
        try (var input = new MemoryCacheImageInputStream(file.getInputStream())) {
            var readers = ImageIO.getImageReaders(input);
            if (!readers.hasNext()) throw invalidImage(maxSide);
            var reader = readers.next();
            try {
                String format = reader.getFormatName().toLowerCase(Locale.ROOT);
                if (!format.equals("png") && !format.equals("jpeg")) throw invalidImage(maxSide);
                reader.setInput(input, true, true);
                if (reader.getWidth(0) > maxSide || reader.getHeight(0) > maxSide) throw invalidImage(maxSide);
                var output = new ByteArrayOutputStream();
                String outputFormat = asPng ? "png" : format;
                if (!ImageIO.write(reader.read(0), outputFormat, output)) throw invalidImage(maxSide);
                return new Image(output.toByteArray(), "image/" + outputFormat);
            } finally {
                reader.dispose();
            }
        } catch (IOException ex) {
            throw invalidImage(maxSide);
        }
    }

    private static ResponseStatusException invalidImage(int maxSide) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST,
                "Use imagens PNG ou JPEG de até 2 MB e " + maxSide + " × " + maxSide + " pixels.");
    }

    record Image(byte[] content, String contentType) {}
}
