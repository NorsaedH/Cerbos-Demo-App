import { TransactionDetail } from "../components/transaction-detail";
import type { Route } from "./+types/view-transaction";

export default function TransactionDetailPage(props: Route.ComponentProps) {
	return <TransactionDetail id={props.params.id} />;
}
