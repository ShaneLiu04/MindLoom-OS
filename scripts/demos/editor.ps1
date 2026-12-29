# A plain Windows text box standing in for "another program". Its text and selection come from stdin.
param([int]$X, [int]$Y, [int]$Wide, [int]$High, [double]$Scale = 1)
Add-Type -AssemblyName System.Windows.Forms
[Console]::InputEncoding = [Text.Encoding]::UTF8
$given = [Console]::In.ReadLine() | ConvertFrom-Json
$form = New-Object Windows.Forms.Form
$form.Text = $given.title
$form.StartPosition = 'Manual'
$form.AutoScaleMode = 'None'
$form.Bounds = New-Object Drawing.Rectangle $X, $Y, $Wide, $High
$form.BackColor = 'White'
$form.ShowInTaskbar = $false
$box = New-Object Windows.Forms.TextBox
$box.Multiline = $true
$box.Dock = 'Fill'
$box.BorderStyle = 'None'
$box.HideSelection = $false
$box.Font = New-Object Drawing.Font 'Microsoft YaHei', (17 * $Scale)
$box.Text = $given.text -replace "`n", "`r`n"
$frame = New-Object Windows.Forms.Panel
$frame.Dock = 'Fill'
$frame.Padding = New-Object Windows.Forms.Padding ([int](54 * $Scale)), ([int](34 * $Scale)), ([int](54 * $Scale)), 20
$frame.Controls.Add($box)
$form.Controls.Add($frame)
$form.Add_Shown({
  $form.TopMost = $true
  $form.Activate()
  $box.Focus() | Out-Null
  $box.Select($box.Text.IndexOf($given.pick), $given.pick.Length)
  $form.TopMost = $false
  [Console]::WriteLine($form.Handle.ToInt64())
})
[Windows.Forms.Application]::Run($form)
