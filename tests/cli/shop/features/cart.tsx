export default function Cart() {
  return (
    <main>
      <h1>Cart</h1>
      <fieldset>
        <legend>Gift wrap</legend>
        <input id="gift" type="checkbox" />
        <label htmlFor="gift">Add to cart</label>
      </fieldset>
      <a href="/">Continue shopping</a>
    </main>
  )
}
