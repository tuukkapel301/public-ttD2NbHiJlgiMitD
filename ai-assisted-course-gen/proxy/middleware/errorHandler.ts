import { StatusCodes } from "http-status-codes";
import APIError from "../errors/apierror.js";
import { Request, Response, NextFunction, ErrorRequestHandler } from "express";
import { ValidationError } from "sequelize";
import { BadRequest } from "../errors/index.js";

const errorHandlerMiddleWare: ErrorRequestHandler = (err, req: Request, res: Response, next: NextFunction): void => {
    console.log(err)

    if (err instanceof APIError) {
        throw new APIError(err.message, err.statusCode)
    }

    if (err instanceof ValidationError) {
        let errors: { [key: string]: string } = {}
        err.errors.forEach((error) => {
            if (error.path) {
                errors[error.path] = error.message
            }
        });
        throw new BadRequest(err.message, StatusCodes.BAD_REQUEST)
    }

    throw new Error('There was an error', err.statusCode)
};

export default errorHandlerMiddleWare