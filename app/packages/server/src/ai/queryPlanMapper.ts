import type {
	PlanExpression,
	PlanExpressionOperand,
	PlanExpressionValue,
	PlanExpressionVariable,
} from "@cerbos/core";

function isExpression(e: PlanExpressionOperand): e is PlanExpression {
	return typeof (e as Partial<PlanExpression>).operator === "string";
}

function isValue(e: PlanExpressionOperand): e is PlanExpressionValue {
	return Object.hasOwn(e, "value");
}

function getOperandVariable(operands: PlanExpressionOperand[]) {
	const op = operands.find((o) => Object.hasOwn(o, "name"));
	if (!op) return;
	return (op as PlanExpressionVariable).name;
}

function getOperandValue(operands: PlanExpressionOperand[]) {
	const op = operands.find((o) => isValue(o));
	if (!op) return;
	return (op as PlanExpressionValue).value;
}

const OPERATORS: Record<string, { fieldCondition: string }> = {
	eq: {
		fieldCondition: "$eq",
	},
	ne: {
		fieldCondition: "$ne",
	},
	in: {
		fieldCondition: "$in",
	},
	lt: {
		fieldCondition: "$lt",
	},
	gt: {
		fieldCondition: "$gt",
	},
	le: {
		fieldCondition: "$lte",
	},
	ge: {
		fieldCondition: "$gte",
	},
};

export function mapOperand(
	operand: PlanExpressionOperand,
	getFieldName: (key: string) => string,
	output: Record<string, unknown> = {},
): Record<string, unknown> {
	if (!isExpression(operand))
		throw Error(
			`Query plan did not contain an expression for operand ${operand}`,
		);

	const { operator, operands } = operand;

	// HANDLE NESTING OPERATIONS: AND/OR/NOT
	if (operator === "and") {
		if (operands.length < 2) throw Error("Expected atleast 2 operands");
		output.$and = operands.map((o) => mapOperand(o, getFieldName, {}));
		return output;
	}

	if (operator === "or") {
		if (operands.length < 2) throw Error("Expected atleast 2 operands");
		output.$or = operands.map((o) => mapOperand(o, getFieldName, {}));
		return output;
	}

	// get the operation parameters
	const operation = OPERATORS[operator];
	if (!operation) throw Error(`Unsupported operator ${operator}`);

	const opVariable = getOperandVariable(operands);
	if (!opVariable) throw Error(`Unexpected variable ${operands}`);

	const opValue = getOperandValue(operands);
	const fieldName = getFieldName(opVariable);

	const fieldPath = fieldName.split(".");
	if (fieldPath.length === 0) {
		throw Error(`Empty field path from ${fieldName}`);
	}

	if (fieldPath.length > 1) {
		const [firstField, ...rest] = fieldPath;
		if (firstField !== undefined) {
			output[firstField] = convertPathToJSON(rest, {
				[operation.fieldCondition]: opValue,
			});
		}
	} else if (fieldPath.length === 1) {
		const [firstField] = fieldPath;
		if (firstField !== undefined) {
			output[firstField] = {
				[operation.fieldCondition]: opValue,
			};
		}
	}
	return output;
}

function convertPathToJSON(
	segments: string[],
	value: unknown,
): Record<string, unknown> {
	const result: Record<string, unknown> = {};

	let current: Record<string, unknown> = result;
	for (let i = 0; i < segments.length; i++) {
		const segment = segments[i];
		if (segment !== undefined) {
			if (i === segments.length - 1) {
				current[segment] = value;
			} else {
				const nextLevel: Record<string, unknown> = {};
				current[segment] = nextLevel;
				current = nextLevel;
			}
		}
	}

	return result;
}
