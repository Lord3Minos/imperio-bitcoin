package br.com.imperiobitcoin.editorial;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
@RestControllerAdvice
class ConflictHandler {
    @ExceptionHandler(DuplicateKeyException.class)
    ProblemDetail duplicate() {
        return ProblemDetail.forStatusAndDetail(
            HttpStatus.CONFLICT, "Nome, identificador ou operação já registrado");
    }
}
