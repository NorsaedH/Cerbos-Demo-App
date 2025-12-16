import { EditTransactionForm } from "../components/edit-transaction-form";
import type { Route } from "./+types/edit-transaction";

export default function EditTransactionPage(props: Route.ComponentProps) {
	return <EditTransactionForm id={props.params.id} />;
}
