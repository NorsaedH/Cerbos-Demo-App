import { ExpenseDetail } from "../components/expense-detail";
import type { Route } from "./+types/view-expense";

export default function ExpenseDetailPage(props: Route.ComponentProps) {
	return <ExpenseDetail id={props.params.id} />;
}
