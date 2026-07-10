*** Settings ***
    Documentation        验证 gateway.dbc 中 BatteryMsg.SOH（健康状态）信号值 >= 0
    Library        BuiltIn
    Library        CAN

*** Variables ***

*** Test Cases ***
CAN BatteryMsg.SOH 信号验证
    [Tags]    can    dbc    gateway    auto
    [Documentation]    验证 gateway.dbc 中 BatteryMsg.SOH（健康状态）信号值 >= 0
    [Setup]    Run Keywords    Log    [TC_CAN_024] 准备 CAN 通道 ${CAN.Ch0}    AND    Log    DBC: gateway.dbc / BatteryMsg (0x104)
    [Teardown]    Log    [TC_CAN_024] CAN 信号验证完成
    Log    开始验证 CAN.Gateway.BatteryMsg.SOH
    Assert Signal    ${CAN.Ch0}    ${CAN.Gateway.BatteryMsg}    ${CAN.Gateway.BatteryMsg.SOH}    >= 0
    Log    CAN.Gateway.BatteryMsg.SOH 断言通过: >= 0

*** Keywords ***
