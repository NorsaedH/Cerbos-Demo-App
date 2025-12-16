import { EditExpenseForm } from "../components/edit-expense-form";
import type { Route } from "./+types/edit-expense";

export default function EditExpensePage(props: Route.ComponentProps) {
	return <EditExpenseForm id={props.params.id} />;
}
