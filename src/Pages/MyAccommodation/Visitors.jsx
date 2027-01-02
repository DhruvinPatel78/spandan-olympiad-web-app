import PeopleList from "./PeopleList";
import { listPublicAccommodationVisitors } from "../../util/publicAccommodationApi";

export default function MyAccommodationVisitors() {
  return (
    <PeopleList
      title="Visitors"
      emptyText="No visitor accommodation records found."
      searchPlaceholder="Name, family ID, or mobile"
      listFn={listPublicAccommodationVisitors}
    />
  );
}
