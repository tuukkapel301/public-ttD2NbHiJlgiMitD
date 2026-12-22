import { StatusCodes } from "http-status-codes"
import APIError from "./apierror.js"

class BadRequest extends APIError {
    constructor(message: string, statusCode: number) {
        super(message, statusCode)
        this.statusCode = StatusCodes.BAD_REQUEST
    }
}

export default BadRequest