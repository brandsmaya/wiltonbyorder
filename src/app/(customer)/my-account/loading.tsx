import styles from "../customer.module.css";

export default function Loading() {
  return <div className={styles.account} aria-busy="true" aria-label="Loading My Account" />;
}
