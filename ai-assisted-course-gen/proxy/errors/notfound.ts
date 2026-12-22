import { StatusCodes } from "http-status-codes"
import APIError from './apierror.js'

class NotFound extends APIError {
    constructor(message: string, statusCode: number) {
        super(message, statusCode)
        this.statusCode = StatusCodes.NOT_FOUND
    }
}

export default NotFound