*** Settings ***
    Documentation        验证 gateway.dbc 中 FuelMsg.FuelPressure（燃油压力）信号值 >= 0
    Library        BuiltIn
    Library        CAN

*** Variables ***

*** Test Cases ***
CAN FuelMsg.FuelPressure 信号验证
    [Tags]    can    dbc    gateway    auto
    [Documentation]    验证 gateway.dbc 中 FuelMsg.FuelPressure（燃油压力）信号值 >= 0
    [Setup]    Run Keywords    Log    [TC_CAN_047] 准备 CAN 通道 ${CAN.Ch0}    AND    Log    DBC: gateway.dbc / FuelMsg (0x10A)
    [Teardown]    Log    [TC_CAN_047] CAN 信号验证完成
    Log    开始验证 CAN.Gateway.FuelMsg.FuelPressure
    Assert Signal    ${CAN.Ch0}    ${CAN.Gateway.FuelMsg}    ${CAN.Gateway.FuelMsg.FuelPressure}    >= 0
    Log    CAN.Gateway.FuelMsg.FuelPressure 断言通过: >= 0

*** Keywords ***
